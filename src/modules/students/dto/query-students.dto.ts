import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Columns a client is allowed to sort by. Restricting to an enum is what makes
 * `ORDER BY ${sortBy}` safe from SQL injection — the value can only ever be one
 * of these whitelisted entity property names.
 */
export enum StudentSortBy {
  FULL_NAME = 'fullName',
  CLASS_NAME = 'className',
  FEE = 'fee',
  ENROLLED_DATE = 'enrolled_date',
  ID = 'id',
}

export enum SortOrder {
  ASC = 'ASC',
  DESC = 'DESC',
}

export class QueryStudentsDto {
  // Free-text search across fullName, fatherName and phone.
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  // Exact class filter, e.g. "Grade 5".
  @IsOptional()
  @IsString()
  @MaxLength(50)
  className?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsEnum(StudentSortBy)
  sortBy?: StudentSortBy;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.toUpperCase() : value,
  )
  @IsEnum(SortOrder)
  sortOrder?: SortOrder;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
