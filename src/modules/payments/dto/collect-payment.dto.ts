import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

import { PaymentMethod } from '../entities/payment.entity';

export class CollectPaymentDto {
  // The monthly fee records to settle in this receipt. The student is derived
  // from these records (and they must all belong to the same student).
  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Type(() => Number)
  feeRecordIds: number[];

  @IsEnum(PaymentMethod)
  method: PaymentMethod;

  // Payment date from the form; defaults to now when omitted.
  @IsOptional()
  @IsDateString()
  paidAt?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
