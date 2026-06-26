import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthUser } from '../auth/types/jwt-payload.interface';
import { CollectPaymentDto } from './dto/collect-payment.dto';
import { PaymentsService } from './payments.service';

// Protected by the global JwtAuthGuard — any authenticated admin can collect.
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  /** KPI aggregates for the Fee Collection page. Declared before :id. */
  @Get('summary')
  summary() {
    return this.paymentsService.summary();
  }

  /** Fetch a single receipt (for view / print). */
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.paymentsService.findOne(id);
  }

  /** Collect a payment for one or more months and issue a receipt. */
  @Post()
  collect(@Body() dto: CollectPaymentDto, @CurrentUser() user: AuthUser) {
    return this.paymentsService.collect(dto, user.id);
  }
}
