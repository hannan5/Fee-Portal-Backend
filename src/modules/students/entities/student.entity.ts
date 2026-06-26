import {
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { FeesRecord } from '../../payments/entities/fees-record.entity';

@Entity('students')
export class Student {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  fullName: string;

  @Column()
  fatherName: string;

  @Column()
  phone: string;

  // `class` is a reserved word in TS/JS, so the property is `className`
  // while the underlying database column stays `class`.
  @Column({ name: 'class' })
  className: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  fee: string;

  @Column({ default: true })
  is_active: boolean;

  @Column({ type: 'date' })
  enrolled_date: Date;

  @OneToMany(() => FeesRecord, (feesRecord) => feesRecord.student)
  feesRecords: FeesRecord[];
}
