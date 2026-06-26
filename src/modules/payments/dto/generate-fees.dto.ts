import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/**
 * Optional overrides for a manual generation run. When omitted, the service
 * generates for the current month/year. Useful for back-filling a missed month
 * or for ops/testing without waiting for the cron.
 */
export class GenerateFeesDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  year?: number;
}
