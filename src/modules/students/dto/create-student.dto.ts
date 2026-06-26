import {
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateStudentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fullName: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fatherName: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^[0-9+\-\s()]{7,20}$/, {
    message: 'phone must be a valid phone number',
  })
  phone: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  className: string;

  // Monetary value; capped to the entity's numeric(10,2) range and 2 decimals.
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(99_999_999.99)
  fee: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  // ISO date string (e.g. "2026-06-25"); defaults to today when omitted.
  @IsOptional()
  @IsDateString()
  enrolledDate?: string;
}
