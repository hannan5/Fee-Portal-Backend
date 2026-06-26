import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThanOrEqual, MoreThan, Repository } from 'typeorm';

import { Student } from '../students/entities/student.entity';
import {
  FeeRecordStatusFilter,
  QueryFeeRecordsDto,
} from './dto/query-fee-records.dto';
import { FeesRecord, FeeStatus } from './entities/fees-record.entity';
import { feeDueDate, isBeforeMonth, monthLabel } from './fees.util';

// Effective, presentation-level status. OVERDUE is derived (a still-PENDING
// month whose date has passed) rather than stored, so no daily job is needed.
export type EffectiveFeeStatus = 'PAID' | 'PENDING' | 'OVERDUE';

export interface LedgerEntry {
  id: number;
  month: number;
  year: number;
  label: string;
  status: EffectiveFeeStatus;
  amountDue: number;
  amountPaid: number;
  balance: number;
  paidAt: Date | null;
  paymentId: number | null;
}

export interface FeeRecordRow {
  feeRecordId: number;
  studentId: number;
  studentName: string;
  className: string;
  month: number;
  year: number;
  monthLabel: string;
  feeAmount: number;
  paidAmount: number;
  remaining: number;
  status: EffectiveFeeStatus;
  dueDate: string;
  // The receipt this month was settled on, when PAID (null while unpaid).
  paymentId: number | null;
}

export interface PaginatedFeeRecords {
  data: FeeRecordRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface StudentFeesResponse {
  student: {
    id: number;
    fullName: string;
    className: string;
    fee: number;
  };
  summary: {
    currentStatus: EffectiveFeeStatus | null;
    pendingMonths: number;
    outstanding: number;
  };
  ledger: LedgerEntry[];
}

// How many students to pull and insert per round. Keeps each transaction and
// the in-memory working set small when generating for thousands of students.
const GENERATION_BATCH_SIZE = 500;

export interface GenerationResult {
  month: number;
  year: number;
  studentsProcessed: number;
  recordsCreated: number;
}

@Injectable()
export class FeesService {
  private readonly logger = new Logger(FeesService.name);

  constructor(
    @InjectRepository(FeesRecord)
    private readonly feesRepository: Repository<FeesRecord>,
    @InjectRepository(Student)
    private readonly studentRepository: Repository<Student>,
  ) {}

  /**
   * Runs at 00:00 on the 1st of every month and generates that month's pending
   * fee records for every active student.
   */
  @Cron('0 0 1 * *', { name: 'monthly-fee-generation' })
  async handleMonthlyGeneration(): Promise<void> {
    const now = new Date();
    const result = await this.generateForMonth(
      now.getFullYear(),
      now.getMonth() + 1,
    );
    this.logger.log(
      `Monthly fee generation for ${result.month}/${result.year}: ` +
        `${result.recordsCreated} record(s) created across ` +
        `${result.studentsProcessed} active student(s).`,
    );
  }

  /**
   * Generates one PENDING fee record per active student for the given month.
   *
   * - Idempotent: re-running creates nothing new thanks to the unique
   *   (student_id, month, year) constraint + ON CONFLICT DO NOTHING.
   * - Batched: walks students by ascending id (keyset pagination) so memory and
   *   lock duration stay bounded regardless of student count.
   * - Scoped: only active students enrolled on or before the end of the target
   *   month are billed.
   */
  async generateForMonth(year: number, month: number): Promise<GenerationResult> {
    // Day 0 of the next month resolves to the last day of the target month, so
    // a student enrolled any time during the month is included.
    const monthEnd = new Date(year, month, 0);

    let lastId = 0;
    let studentsProcessed = 0;
    let recordsCreated = 0;

    for (;;) {
      const students = await this.studentRepository.find({
        select: { id: true },
        where: {
          id: MoreThan(lastId),
          is_active: true,
          enrolled_date: LessThanOrEqual(monthEnd),
        },
        order: { id: 'ASC' },
        take: GENERATION_BATCH_SIZE,
      });

      if (students.length === 0) {
        break;
      }

      const rows = students.map((student) => ({
        student_id: student.id,
        month,
        year,
        // Pay-in-full model: a fresh record starts unpaid and PENDING. The
        // expected amount is read live from student.fee at collection time.
        amount_paid: '0',
        status: FeeStatus.PENDING,
      }));

      const insertResult = await this.feesRepository
        .createQueryBuilder()
        .insert()
        .into(FeesRecord)
        .values(rows)
        .orIgnore() // ON CONFLICT DO NOTHING — safe to re-run
        .execute();

      // With ON CONFLICT DO NOTHING, only actually-inserted rows are returned,
      // so raw.length is the true count of newly-created records.
      recordsCreated += Array.isArray(insertResult.raw)
        ? insertResult.raw.length
        : 0;
      studentsProcessed += students.length;
      lastId = students[students.length - 1].id;
    }

    return { month, year, studentsProcessed, recordsCreated };
  }

  /**
   * Generates the current month's fee record for a single student. Called when a
   * student is created so a mid-month enrollee is billable immediately, instead
   * of waiting for the next monthly cron. Idempotent and safe to call anytime.
   */
  async generateCurrentMonthForStudent(student: Student): Promise<boolean> {
    const now = new Date();
    return this.generateForStudentMonth(
      student,
      now.getFullYear(),
      now.getMonth() + 1,
    );
  }

  /**
   * Inserts one fee record for a student/month, skipping inactive students or
   * those enrolled after the target month. Returns true if a record was created.
   */
  async generateForStudentMonth(
    student: Student,
    year: number,
    month: number,
  ): Promise<boolean> {
    if (!student.is_active) return false;

    // Don't bill a student for a month before they enrolled.
    const monthEnd = new Date(year, month, 0);
    if (new Date(student.enrolled_date) > monthEnd) return false;

    const result = await this.feesRepository
      .createQueryBuilder()
      .insert()
      .into(FeesRecord)
      .values({
        student_id: student.id,
        month,
        year,
        amount_paid: '0',
        status: FeeStatus.PENDING,
      })
      .orIgnore() // ON CONFLICT DO NOTHING — never duplicates an existing month
      .execute();

    return Array.isArray(result.raw) && result.raw.length > 0;
  }

  /**
   * Lists monthly fee records across students for the Fee Collection table,
   * with month/year/status/class filters and pagination. Fee amounts are read
   * live from student.fee; status (PAID/OVERDUE/PENDING) is derived per row.
   */
  async listFeeRecords(query: QueryFeeRecordsDto): Promise<PaginatedFeeRecords> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    const qb = this.feesRepository
      .createQueryBuilder('fr')
      .innerJoinAndSelect('fr.student', 's');

    if (query.month !== undefined) {
      qb.andWhere('fr.month = :month', { month: query.month });
    }
    if (query.year !== undefined) {
      qb.andWhere('fr.year = :year', { year: query.year });
    }
    if (query.className) {
      qb.andWhere('s.className = :className', { className: query.className });
    }

    // Status filter against the *derived* status. "overdue" = unpaid and the
    // month is strictly before the current month; "unpaid" = unpaid otherwise.
    const isPastMonth =
      '(fr.year < :cy OR (fr.year = :cy AND fr.month < :cm))';
    if (query.status === FeeRecordStatusFilter.PAID) {
      qb.andWhere('fr.status = :paid', { paid: FeeStatus.PAID });
    } else if (query.status === FeeRecordStatusFilter.OVERDUE) {
      qb.andWhere('fr.status != :paid', { paid: FeeStatus.PAID })
        .andWhere(isPastMonth, { cy: currentYear, cm: currentMonth });
    } else if (query.status === FeeRecordStatusFilter.UNPAID) {
      qb.andWhere('fr.status != :paid', { paid: FeeStatus.PAID })
        .andWhere(`NOT ${isPastMonth}`, { cy: currentYear, cm: currentMonth });
    }

    qb.orderBy('fr.year', 'DESC')
      .addOrderBy('fr.month', 'DESC')
      .addOrderBy('s.fullName', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    const [records, total] = await qb.getManyAndCount();

    const data: FeeRecordRow[] = records.map((record) => {
      const isPaid = record.status === FeeStatus.PAID;
      const feeAmount = Number(record.student.fee);
      const status: EffectiveFeeStatus = isPaid
        ? 'PAID'
        : isBeforeMonth(record.year, record.month, currentYear, currentMonth)
          ? 'OVERDUE'
          : 'PENDING';

      return {
        feeRecordId: record.id,
        studentId: record.student.id,
        studentName: record.student.fullName,
        className: record.student.className,
        month: record.month,
        year: record.year,
        monthLabel: monthLabel(record.year, record.month),
        feeAmount,
        paidAmount: Number(record.amount_paid),
        remaining: isPaid ? 0 : feeAmount,
        status,
        dueDate: feeDueDate(record.year, record.month),
        paymentId: record.payment_id ?? null,
      };
    });

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  /**
   * Returns a student's monthly fee ledger plus a summary, for the Receive
   * Payment screen. Expected amounts are read live from student.fee (pay-in-full
   * model), so a record is either fully PAID or carries its full fee as balance.
   */
  async getStudentFees(studentId: number): Promise<StudentFeesResponse> {
    const student = await this.studentRepository.findOne({
      where: { id: studentId },
    });
    if (!student) {
      throw new NotFoundException(`Student with id ${studentId} not found`);
    }

    const records = await this.feesRepository.find({
      where: { student_id: studentId },
      order: { year: 'ASC', month: 'ASC' },
    });

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const amountDue = Number(student.fee);

    const ledger: LedgerEntry[] = records.map((record) => {
      const isPaid = record.status === FeeStatus.PAID;
      const status: EffectiveFeeStatus = isPaid
        ? 'PAID'
        : isBeforeMonth(record.year, record.month, currentYear, currentMonth)
          ? 'OVERDUE'
          : 'PENDING';

      return {
        id: record.id,
        month: record.month,
        year: record.year,
        label: monthLabel(record.year, record.month),
        status,
        amountDue,
        amountPaid: Number(record.amount_paid),
        balance: isPaid ? 0 : amountDue,
        paidAt: record.paid_at,
        paymentId: record.payment_id,
      };
    });

    const current = ledger.find(
      (entry) => entry.year === currentYear && entry.month === currentMonth,
    );

    return {
      student: {
        id: student.id,
        fullName: student.fullName,
        className: student.className,
        fee: amountDue,
      },
      summary: {
        currentStatus: current?.status ?? null,
        pendingMonths: ledger.filter((entry) => entry.status !== 'PAID').length,
        outstanding: ledger.reduce((sum, entry) => sum + entry.balance, 0),
      },
      ledger,
    };
  }
}
