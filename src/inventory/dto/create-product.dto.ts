import { Type } from 'class-transformer';
import {
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

const MONEY_PATTERN = /^(0|[1-9]\d{0,9})(\.\d{1,2})?$/;

export class CreateProductDto {
  @IsMongoId()
  categoryId!: string;

  @IsOptional()
  @IsMongoId()
  supplierId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  sku!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(180)
  productName!: string;

  @IsString()
  @Matches(MONEY_PATTERN)
  costPrice = '0.00';

  @IsString()
  @Matches(MONEY_PATTERN)
  sellingPrice!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  stockQuantity = 0;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  lowStockThreshold = 0;
}
