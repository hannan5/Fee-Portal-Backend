import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { Admin } from '../../auth/entities/admin.entity';
import { Student } from '../../students/entities/student.entity';
import { FeesRecord } from './fees-record.entity';

export enum PaymentMethod {
  CASH = 'CASH',
  CARD = 'CARD',
  UPI = 'UPI',
  BANK_TRANSFER = 'BANK_TRANSFER',
  CHEQUE = 'CHEQUE',
}

/**
 * A receipt: one collection event that settles one or more monthly fee records
 * for a single student. This is the audit trail — who collected how much, when,
 * via which method.
 */
@Entity('payments')
export class Payment {
  @PrimaryGeneratedColumn()
  id: number;

  // Human-facing receipt identifier, e.g. "RCPT-100001". Generated from a
  // dedicated sequence so numbers are stable and unique under concurrency.
  @Column({ unique: true })
  receipt_no: string;

  @Column()
  student_id: number;

  @ManyToOne(() => Student, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'student_id' })
  student: Student;

  // The admin who collected the payment.
  @Column()
  collected_by: number;

  @ManyToOne(() => Admin, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'collected_by' })
  collector: Admin;

  @Column({ type: 'enum', enum: PaymentMethod })
  method: PaymentMethod;

  // Total amount collected across all months in this receipt.
  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: string;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  // The effective payment date (chosen on the form); may differ from created_at.
  @Column({ type: 'timestamptz' })
  paid_at: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @OneToMany(() => FeesRecord, (feesRecord) => feesRecord.payment)
  feesRecords: FeesRecord[];
}
