import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { InventoryModule } from '../inventory/inventory.module.js';
import { Payment, PaymentSchema } from './schemas/payment.schema.js';
import { SaleItem, SaleItemSchema } from './schemas/sale-item.schema.js';
import { Sale, SaleSchema } from './schemas/sale.schema.js';
import { SalesController } from './sales.controller.js';
import { SalesService } from './sales.service.js';

@Module({
  imports: [
    InventoryModule,
    MongooseModule.forFeature([
      { name: Payment.name, schema: PaymentSchema },
      { name: Sale.name, schema: SaleSchema },
      { name: SaleItem.name, schema: SaleItemSchema },
    ]),
  ],
  controllers: [SalesController],
  providers: [JwtAuthGuard, SalesService],
})
export class SalesModule {}
