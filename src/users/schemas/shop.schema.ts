import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ timestamps: true })
export class Shop {
  @Prop({ required: true, trim: true })
  shopName!: string;

  @Prop({ trim: true })
  address?: string;

  @Prop({ trim: true })
  phone?: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email!: string;
}

export const ShopSchema = SchemaFactory.createForClass(Shop);
