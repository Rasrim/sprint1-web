import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';
import { Product } from '../../inventory/schemas/product.schema.js';
import { Sale } from './sale.schema.js';

@Schema({ timestamps: true })
export class SaleItem {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Sale.name, required: true })
  saleId!: Types.ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: Product.name,
    required: true,
  })
  productId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  productName!: string;

  @Prop({ required: true, min: 1 })
  quantity!: number;

  @Prop({ type: MongooseSchema.Types.Decimal128, required: true })
  unitPrice!: Types.Decimal128;

  @Prop({ type: MongooseSchema.Types.Decimal128, required: true })
  lineTotal!: Types.Decimal128;
}

export const SaleItemSchema = SchemaFactory.createForClass(SaleItem);
SaleItemSchema.index({ saleId: 1 });
