import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Student } from '../students/entities/student.entity';
import { FeesController } from './fees.controller';
import { FeesService } from './fees.service';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { FeesRecord } from './entities/fees-record.entity';
import { Payment } from './entities/payment.entity';

@Module({
  imports: [TypeOrmModule.forFeature([FeesRecord, Student, Payment])],
  controllers: [FeesController, PaymentsController],
  providers: [FeesService, PaymentsService],
  exports: [FeesService, PaymentsService],
})
export class PaymentsModule {}
