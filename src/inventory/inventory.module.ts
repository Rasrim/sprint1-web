import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Category, CategorySchema } from './schemas/category.schema.js';
import { Customer, CustomerSchema } from './schemas/customer.schema.js';
import { Product, ProductSchema } from './schemas/product.schema.js';
import {
  StockMovement,
  StockMovementSchema,
} from './schemas/stock-movement.schema.js';
import { Supplier, SupplierSchema } from './schemas/supplier.schema.js';
import { InventoryController } from './inventory.controller.js';
import { InventoryService } from './inventory.service.js';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Category.name, schema: CategorySchema },
      { name: Customer.name, schema: CustomerSchema },
      { name: Product.name, schema: ProductSchema },
      { name: StockMovement.name, schema: StockMovementSchema },
      { name: Supplier.name, schema: SupplierSchema },
    ]),
  ],
  controllers: [InventoryController],
  providers: [InventoryService, JwtAuthGuard],
  exports: [MongooseModule],
})
export class InventoryModule {}
