import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';

import { Student } from '../students/entities/student.entity';
import { CollectPaymentDto } from './dto/collect-payment.dto';
import { FeesRecord, FeeStatus } from './entities/fees-record.entity';
import { Payment } from './entities/payment.entity';
import { monthLabel } from './fees.util';

export interface ReceiptDetail {
  receiptNo: string;
  paymentId: number;
  student: { id: number; fullName: string; className: string };
  collectedBy: { id: number; email: string };
  method: string;
  amount: string;
  note: string | null;
  paidAt: Date;
  createdAt: Date;
  months: Array<{
    feeRecordId: number;
    month: number;
    year: number;
    label: string;
    amount: string;
  }>;
}

export interface PaymentsSummary {
  totalCollected: number;
  collectedThisMonth: number;
  totalReceipts: number;
  month: number;
  year: number;
}

export interface ReceiptResponse {
  receiptNo: string;
  paymentId: number;
  studentId: number;
  studentName: string;
  method: string;
  amount: string;
  paidAt: Date;
  note: string | null;
  collectedBy: number;
  months: Array<{
    feeRecordId: number;
    month: number;
    year: number;
    label: string;
    amount: string;
  }>;
}

@Injectable()
export class PaymentsService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @InjectRepository(Payment)
    private readonly paymentRepository: Repository<Payment>,
  ) {}

  /** Fetches a single receipt with its student, collector and settled months. */
  async findOne(id: number): Promise<ReceiptDetail> {
    const payment = await this.paymentRepository
      .createQueryBuilder('p')
      .innerJoinAndSelect('p.student', 's')
      // Select only safe collector fields — never expose the password hash.
      .innerJoin('p.collector', 'a')
      .addSelect(['a.id', 'a.email'])
      .leftJoinAndSelect('p.feesRecords', 'fr')
      .where('p.id = :id', { id })
      .orderBy('fr.year', 'ASC')
      .addOrderBy('fr.month', 'ASC')
      .getOne();

    if (!payment) {
      throw new NotFoundException(`Receipt with id ${id} not found`);
    }

    return {
      receiptNo: payment.receipt_no,
      paymentId: payment.id,
      student: {
        id: payment.student.id,
        fullName: payment.student.fullName,
        className: payment.student.className,
      },
      collectedBy: {
        id: payment.collector.id,
        email: payment.collector.email,
      },
      method: payment.method,
      amount: payment.amount,
      note: payment.note,
      paidAt: payment.paid_at,
      createdAt: payment.created_at,
      months: (payment.feesRecords ?? []).map((r) => ({
        feeRecordId: r.id,
        month: r.month,
        year: r.year,
        label: monthLabel(r.year, r.month),
        amount: r.amount_paid,
      })),
    };
  }

  /** Aggregates for the Fee Collection KPI cards. */
  async summary(): Promise<PaymentsSummary> {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const monthStart = new Date(year, month - 1, 1);
    const monthEnd = new Date(year, month, 1);

    const allTime = await this.paymentRepository
      .createQueryBuilder('p')
      .select('COALESCE(SUM(p.amount), 0)', 'sum')
      .addSelect('COUNT(*)', 'count')
      .getRawOne<{ sum: string | null; count: string }>();

    const thisMonth = await this.paymentRepository
      .createQueryBuilder('p')
      .select('COALESCE(SUM(p.amount), 0)', 'sum')
      .where('p.paid_at >= :monthStart AND p.paid_at < :monthEnd', {
        monthStart,
        monthEnd,
      })
      .getRawOne<{ sum: string | null }>();

    return {
      totalCollected: Number(allTime?.sum ?? 0),
      collectedThisMonth: Number(thisMonth?.sum ?? 0),
      totalReceipts: Number(allTime?.count ?? 0),
      month,
      year,
    };
  }

  /**
   * Records a payment that settles one or more monthly fee records for a single
   * student, producing a receipt. Runs in a transaction with a row lock on the
   * targeted records so two collectors can never pay the same month twice.
   */
  async collect(dto: CollectPaymentDto, adminId: number): Promise<ReceiptResponse> {
    return this.dataSource.transaction(async (manager) => {
      const feesRepo = manager.getRepository(FeesRecord);

      // Lock the targeted records for the duration of the transaction.
      const records = await feesRepo.find({
        where: { id: In(dto.feeRecordIds) },
        order: { year: 'ASC', month: 'ASC' },
        lock: { mode: 'pessimistic_write' },
      });

      if (records.length !== dto.feeRecordIds.length) {
        throw new NotFoundException('One or more fee records were not found');
      }

      const studentIds = new Set(records.map((r) => r.student_id));
      if (studentIds.size > 1) {
        throw new BadRequestException(
          'All fee records must belong to the same student',
        );
      }

      const alreadyPaid = records.filter((r) => r.status === FeeStatus.PAID);
      if (alreadyPaid.length > 0) {
        throw new ConflictException(
          `Already paid: ${alreadyPaid
            .map((r) => monthLabel(r.year, r.month))
            .join(', ')}`,
        );
      }

      const studentId = records[0].student_id;
      const student = await manager
        .getRepository(Student)
        .findOne({ where: { id: studentId } });
      if (!student) {
        throw new NotFoundException(`Student with id ${studentId} not found`);
      }

      // Pay-in-full: each month is settled at the student's current fee.
      const total = Number(student.fee) * records.length;
      const paidAt = dto.paidAt ? new Date(dto.paidAt) : new Date();

      // Concurrency-safe, gap-free receipt number from the dedicated sequence.
      const seq: Array<{ nextval: string }> = await manager.query(
        `SELECT nextval('receipt_no_seq') AS nextval`,
      );
      const receiptNo = `RCPT-${seq[0].nextval}`;

      const paymentRepo = manager.getRepository(Payment);
      const payment = await paymentRepo.save(
        paymentRepo.create({
          receipt_no: receiptNo,
          student_id: studentId,
          collected_by: adminId,
          method: dto.method,
          amount: total.toFixed(2),
          note: dto.note ?? null,
          paid_at: paidAt,
        }),
      );

      for (const record of records) {
        record.amount_paid = student.fee;
        record.status = FeeStatus.PAID;
        record.paid_at = paidAt;
        record.payment_id = payment.id;
      }
      await feesRepo.save(records);

      return {
        receiptNo: payment.receipt_no,
        paymentId: payment.id,
        studentId,
        studentName: student.fullName,
        method: payment.method,
        amount: payment.amount,
        paidAt: payment.paid_at,
        note: payment.note,
        collectedBy: adminId,
        months: records.map((r) => ({
          feeRecordId: r.id,
          month: r.month,
          year: r.year,
          label: monthLabel(r.year, r.month),
          amount: student.fee,
        })),
      };
    });
  }
}
