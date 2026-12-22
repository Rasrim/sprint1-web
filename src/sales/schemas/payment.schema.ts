import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';
import { Sale } from './sale.schema.js';

@Schema({ timestamps: true })
export class Payment {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Sale.name, required: true })
  saleId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.Decimal128, required: true, min: 0 })
  amount!: Types.Decimal128;

  @Prop({ required: true, trim: true })
  paymentMethod!: string;

  @Prop({
    required: true,
    enum: ['PENDING', 'COMPLETED', 'FAILED', 'REFUNDED'],
    default: 'COMPLETED',
  })
  paymentStatus!: string;
}

export const PaymentSchema = SchemaFactory.createForClass(Payment);
