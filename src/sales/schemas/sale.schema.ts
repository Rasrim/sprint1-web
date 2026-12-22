import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';
import { Customer } from '../../inventory/schemas/customer.schema.js';
import { Shop } from '../../users/schemas/shop.schema.js';
import { User } from '../../users/schemas/user.schema.js';

@Schema({ timestamps: true })
export class Sale {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Shop.name, required: true })
  shopId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Customer.name })
  customerId?: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: User.name, required: true })
  adminId!: Types.ObjectId;

  @Prop({ required: true, unique: true })
  invoiceNumber!: string;

  @Prop({ type: MongooseSchema.Types.Decimal128, required: true })
  subtotal!: Types.Decimal128;

  @Prop({
    type: MongooseSchema.Types.Decimal128,
    required: true,
    default: '0.00',
  })
  discount!: Types.Decimal128;

  @Prop({
    type: MongooseSchema.Types.Decimal128,
    required: true,
    default: '0.00',
  })
  tax!: Types.Decimal128;

  @Prop({ type: MongooseSchema.Types.Decimal128, required: true })
  grandTotal!: Types.Decimal128;

  @Prop({ required: true })
  idempotencyKey!: string;

  @Prop({ required: true })
  requestHash!: string;
}

export const SaleSchema = SchemaFactory.createForClass(Sale);
SaleSchema.index({ shopId: 1, idempotencyKey: 1 }, { unique: true });
