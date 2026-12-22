import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';
import { Category } from './category.schema.js';
import { Supplier } from './supplier.schema.js';
import { Shop } from '../../users/schemas/shop.schema.js';

@Schema({ timestamps: true })
export class Product {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Shop.name, required: true })
  shopId!: Types.ObjectId;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: Category.name,
    required: true,
  })
  categoryId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Supplier.name })
  supplierId?: Types.ObjectId;

  @Prop({ required: true, trim: true })
  sku!: string;

  @Prop({ required: true, trim: true })
  productName!: string;

  @Prop({
    type: MongooseSchema.Types.Decimal128,
    required: true,
    default: '0.00',
  })
  costPrice!: Types.Decimal128;

  @Prop({ type: MongooseSchema.Types.Decimal128, required: true })
  sellingPrice!: Types.Decimal128;

  @Prop({ required: true, min: 0, default: 0 })
  stockQuantity!: number;

  @Prop({ required: true, min: 0, default: 0 })
  lowStockThreshold!: number;
}

export const ProductSchema = SchemaFactory.createForClass(Product);
ProductSchema.index({ shopId: 1, sku: 1 }, { unique: true });
ProductSchema.index({ shopId: 1, stockQuantity: 1 });
