import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import { SalesService } from './sales.service.js';

@Controller('sales')
@UseGuards(JwtAuthGuard)
export class SalesController {
  constructor(private readonly salesService: SalesService) {}

  @Post()
  create(
    @Body() createSaleDto: CreateSaleDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() request: Request,
  ) {
    if (!idempotencyKey || idempotencyKey.length > 128) {
      throw new BadRequestException(
        'Idempotency-Key header is required and must be at most 128 characters',
      );
    }
    if (!request.admin) {
      throw new BadRequestException('Authenticated admin context is missing');
    }

    return this.salesService.createSale(
      createSaleDto,
      request.admin,
      idempotencyKey,
    );
  }
}
