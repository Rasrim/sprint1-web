import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';
import { Product } from './product.schema.js';
import { User } from '../../users/schemas/user.schema.js';

@Schema({ timestamps: true })
export class StockMovement {
  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: Product.name,
    required: true,
    index: true,
  })
  productId!: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: User.name, required: true })
  adminId!: Types.ObjectId;

  @Prop({ required: true, enum: ['IN', 'OUT', 'ADJUSTMENT', 'SALE'] })
  movementType!: string;

  @Prop({
    required: true,
    validate: { validator: (quantity: number) => quantity !== 0 },
  })
  quantityChange!: number;

  @Prop({ trim: true, maxlength: 500 })
  note?: string;
}

export const StockMovementSchema = SchemaFactory.createForClass(StockMovement);
