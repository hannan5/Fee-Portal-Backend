import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

export enum AdminRole {
  STAFF = 'STAFF',
  OWNER = 'OWNER',
}

@Entity('admins')
export class Admin {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  email: string;

  @Column()
  password: string;

  @Column({
    type: 'enum',
    enum: AdminRole,
    default: AdminRole.STAFF,
  })
  role: AdminRole;
}
