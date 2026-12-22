import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';
import { Shop } from '../../users/schemas/shop.schema.js';

@Schema({ timestamps: true })
export class Customer {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Shop.name, required: true })
  shopId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  customerName!: string;

  @Prop({ trim: true })
  phone?: string;

  @Prop({ trim: true })
  address?: string;
}

export const CustomerSchema = SchemaFactory.createForClass(Customer);
CustomerSchema.index({ shopId: 1, customerName: 1 });
