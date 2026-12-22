import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, HydratedDocument, Model } from 'mongoose';
import { Types } from 'mongoose';
import type { AuthenticatedAdmin } from '../auth/authenticated-admin.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { Category } from './schemas/category.schema.js';
import { Product } from './schemas/product.schema.js';
import { StockMovement } from './schemas/stock-movement.schema.js';
import { Supplier } from './schemas/supplier.schema.js';

@Injectable()
export class InventoryService {
  constructor(
    @InjectModel(Category.name) private readonly categoryModel: Model<Category>,
    @InjectModel(Product.name) private readonly productModel: Model<Product>,
    @InjectModel(Supplier.name) private readonly supplierModel: Model<Supplier>,
    @InjectModel(StockMovement.name)
    private readonly stockMovementModel: Model<StockMovement>,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  async createCategory(
    createCategoryDto: CreateCategoryDto,
    admin: AuthenticatedAdmin,
  ) {
    try {
      const category = await this.categoryModel.create({
        shopId: new Types.ObjectId(admin.shopId),
        categoryName: createCategoryDto.categoryName,
      });
      return {
        categoryId: category._id.toString(),
        categoryName: category.categoryName,
      };
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException(
          'A category with this name already exists in this shop',
        );
      }
      throw error;
    }
  }

  async listCategories(admin: AuthenticatedAdmin) {
    const categories = await this.categoryModel
      .find({ shopId: new Types.ObjectId(admin.shopId) })
      .sort({ categoryName: 1 })
      .exec();
    return categories.map((category) => ({
      categoryId: category._id.toString(),
      categoryName: category.categoryName,
    }));
  }

  async createProduct(
    createProductDto: CreateProductDto,
    admin: AuthenticatedAdmin,
  ) {
    const shopId = new Types.ObjectId(admin.shopId);
    const adminId = new Types.ObjectId(admin.adminId);
    const session = await this.connection.startSession();
    let createdProduct: HydratedDocument<Product> | undefined;

    try {
      await session.withTransaction(async () => {
        const category = await this.categoryModel
          .findOne({
            _id: new Types.ObjectId(createProductDto.categoryId),
            shopId,
          })
          .session(session)
          .exec();
        if (!category) {
          throw new NotFoundException('Category not found in this shop');
        }

        if (createProductDto.supplierId) {
          const supplier = await this.supplierModel
            .findOne({
              _id: new Types.ObjectId(createProductDto.supplierId),
              shopId,
            })
            .session(session)
            .exec();
          if (!supplier) {
            throw new NotFoundException('Supplier not found in this shop');
          }
        }

        const product = new this.productModel({
          shopId,
          categoryId: category._id,
          supplierId: createProductDto.supplierId
            ? new Types.ObjectId(createProductDto.supplierId)
            : undefined,
          sku: createProductDto.sku.trim(),
          productName: createProductDto.productName.trim(),
          costPrice: Types.Decimal128.fromString(createProductDto.costPrice),
          sellingPrice: Types.Decimal128.fromString(
            createProductDto.sellingPrice,
          ),
          stockQuantity: createProductDto.stockQuantity,
          lowStockThreshold: createProductDto.lowStockThreshold,
        });
        await product.save({ session });

        if (product.stockQuantity > 0) {
          await new this.stockMovementModel({
            productId: product._id,
            adminId,
            movementType: 'IN',
            quantityChange: product.stockQuantity,
            note: 'Opening stock',
          }).save({ session });
        }

        createdProduct = product;
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException('A product with this SKU already exists');
      }
      throw error;
    } finally {
      await session.endSession();
    }

    if (!createdProduct) {
      throw new InternalServerErrorException(
        'Product creation did not complete',
      );
    }
    return toProductResponse(createdProduct);
  }

  async listProducts(admin: AuthenticatedAdmin) {
    const products = await this.productModel
      .find({ shopId: new Types.ObjectId(admin.shopId) })
      .sort({ productName: 1 })
      .limit(200)
      .exec();
    return products.map(toProductResponse);
  }
}

function toProductResponse(product: HydratedDocument<Product>) {
  return {
    productId: product._id.toString(),
    categoryId: product.categoryId.toString(),
    supplierId: product.supplierId?.toString() ?? null,
    sku: product.sku,
    productName: product.productName,
    costPrice: product.costPrice.toString(),
    sellingPrice: product.sellingPrice.toString(),
    stockQuantity: product.stockQuantity,
    lowStockThreshold: product.lowStockThreshold,
  };
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000
  );
}
