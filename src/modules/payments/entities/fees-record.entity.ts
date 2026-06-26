import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

import { Student } from '../../students/entities/student.entity';
import { Payment } from './payment.entity';

export enum FeeStatus {
  PAID = 'PAID',
  PENDING = 'PENDING',
  OVERDUE = 'OVERDUE',
}

@Entity('fees_records')
@Unique(['student_id', 'month', 'year'])
export class FeesRecord {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  student_id: number;

  @ManyToOne(() => Student, (student) => student.feesRecords)
  @JoinColumn({ name: 'student_id' })
  student: Student;

  @Column({ type: 'int' })
  month: number;

  @Column({ type: 'int' })
  year: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount_paid: string;

  @Column({
    type: 'enum',
    enum: FeeStatus,
    default: FeeStatus.PENDING,
  })
  status: FeeStatus;

  @Column({ type: 'timestamptz', nullable: true })
  paid_at: Date | null;

  // The receipt that settled this month, if any. Null while still unpaid; set to
  // null (not cascaded-delete) if the payment is ever removed, so the underlying
  // monthly obligation survives.
  @Column({ type: 'int', nullable: true })
  payment_id: number | null;

  @ManyToOne(() => Payment, (payment) => payment.feesRecords, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'payment_id' })
  payment: Payment | null;
}
