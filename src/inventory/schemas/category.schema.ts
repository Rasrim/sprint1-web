import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';
import { Shop } from '../../users/schemas/shop.schema.js';

@Schema({ timestamps: true })
export class Category {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: Shop.name, required: true })
  shopId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  categoryName!: string;
}

export const CategorySchema = SchemaFactory.createForClass(Category);
CategorySchema.index({ shopId: 1, categoryName: 1 }, { unique: true });
