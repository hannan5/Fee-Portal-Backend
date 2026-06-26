import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { AdminRole } from '../auth/entities/admin.entity';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { GenerateFeesDto } from './dto/generate-fees.dto';
import { QueryFeeRecordsDto } from './dto/query-fee-records.dto';
import { FeesService } from './fees.service';

// Empty controller prefix so routes can live under both /fees and /students.
// All routes are protected by the global JwtAuthGuard.
@Controller()
export class FeesController {
  constructor(private readonly feesService: FeesService) {}

  /**
   * Manually trigger fee-record generation for a month (defaults to the current
   * month). Mirrors the monthly cron. Restricted to OWNER.
   */
  @Post('fees/generate')
  @HttpCode(HttpStatus.OK)
  @Roles(AdminRole.OWNER)
  @UseGuards(RolesGuard)
  generate(@Body() dto: GenerateFeesDto) {
    const now = new Date();
    return this.feesService.generateForMonth(
      dto.year ?? now.getFullYear(),
      dto.month ?? now.getMonth() + 1,
    );
  }

  /** The Fee Collection table: monthly fee records with filters + pagination. */
  @Get('fees')
  listFeeRecords(@Query() query: QueryFeeRecordsDto) {
    return this.feesService.listFeeRecords(query);
  }

  /** A student's monthly fee ledger + summary for the Receive Payment screen. */
  @Get('students/:studentId/fees')
  getStudentFees(@Param('studentId', ParseIntPipe) studentId: number) {
    return this.feesService.getStudentFees(studentId);
  }
}
