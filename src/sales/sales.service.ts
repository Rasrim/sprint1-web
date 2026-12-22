import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { createHash, randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import type {
  ClientSession,
  Connection,
  HydratedDocument,
  Model,
} from 'mongoose';
import type { AuthenticatedAdmin } from '../auth/authenticated-admin.js';
import { Customer } from '../inventory/schemas/customer.schema.js';
import { Product } from '../inventory/schemas/product.schema.js';
import { StockMovement } from '../inventory/schemas/stock-movement.schema.js';
import { CreateSaleDto } from './dto/create-sale.dto.js';
import { centsToMoney, moneyToCents } from './money.js';
import { SaleItem } from './schemas/sale-item.schema.js';
import { Sale } from './schemas/sale.schema.js';

@Injectable()
export class SalesService {
  constructor(
    @InjectModel(Sale.name) private readonly saleModel: Model<Sale>,
    @InjectModel(SaleItem.name) private readonly saleItemModel: Model<SaleItem>,
    @InjectModel(Product.name) private readonly productModel: Model<Product>,
    @InjectModel(Customer.name) private readonly customerModel: Model<Customer>,
    @InjectModel(StockMovement.name)
    private readonly stockMovementModel: Model<StockMovement>,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  async createSale(
    createSaleDto: CreateSaleDto,
    admin: AuthenticatedAdmin,
    idempotencyKey: string,
  ) {
    const items = createSaleDto.items
      .map(({ productId, quantity }) => ({
        productId: productId.toLowerCase(),
        quantity,
      }))
      .sort((left, right) => left.productId.localeCompare(right.productId));
    if (new Set(items.map((item) => item.productId)).size !== items.length) {
      throw new BadRequestException(
        'Each product may appear only once per invoice',
      );
    }

    const discountCents = moneyToCents(createSaleDto.discount);
    const taxCents = moneyToCents(createSaleDto.tax);
    const requestHash = createHash('sha256')
      .update(
        JSON.stringify({
          customerId: createSaleDto.customerId ?? null,
          discount: discountCents.toString(),
          tax: taxCents.toString(),
          items,
        }),
      )
      .digest('hex');

    const shopId = new Types.ObjectId(admin.shopId);
    const adminId = new Types.ObjectId(admin.adminId);
    const invoiceNumber = `SB-${randomUUID().toUpperCase()}`;
    const session = await this.connection.startSession();
    let response: SaleResponse | undefined;

    try {
      await session.withTransaction(async () => {
        const existingSale = await this.saleModel
          .findOne({ shopId, idempotencyKey })
          .session(session)
          .exec();

        if (existingSale) {
          if (existingSale.requestHash !== requestHash) {
            throw new ConflictException(
              'Idempotency key was already used for a different request',
            );
          }
          response = await this.toResponse(existingSale, session);
          return;
        }

        if (createSaleDto.customerId) {
          const customer = await this.customerModel
            .findOne({
              _id: new Types.ObjectId(createSaleDto.customerId),
              shopId,
            })
            .session(session)
            .exec();
          if (!customer) {
            throw new NotFoundException('Customer not found in this shop');
          }
        }

        const productIds = items.map(
          (item) => new Types.ObjectId(item.productId),
        );
        const products = await this.productModel
          .find({ _id: { $in: productIds }, shopId })
          .sort({ _id: 1 })
          .session(session)
          .exec();
        if (products.length !== items.length) {
          throw new NotFoundException(
            'One or more products were not found in this shop',
          );
        }

        const productsById = new Map(
          products.map((product) => [product._id.toString(), product]),
        );
        let subtotalCents = 0n;
        const lines = items.map((item) => {
          const product = productsById.get(item.productId);
          if (!product) {
            throw new NotFoundException('Product not found in this shop');
          }
          if (product.stockQuantity < item.quantity) {
            throw new ConflictException(
              `Insufficient stock for ${product.productName}`,
            );
          }

          const unitPriceCents = moneyToCents(product.sellingPrice.toString());
          const lineTotalCents = unitPriceCents * BigInt(item.quantity);
          subtotalCents += lineTotalCents;
          return { item, product, unitPriceCents, lineTotalCents };
        });

        if (discountCents > subtotalCents) {
          throw new BadRequestException(
            'Discount cannot exceed the invoice subtotal',
          );
        }

        const grandTotalCents = subtotalCents - discountCents + taxCents;
        const sale = new this.saleModel({
          shopId,
          customerId: createSaleDto.customerId
            ? new Types.ObjectId(createSaleDto.customerId)
            : undefined,
          adminId,
          invoiceNumber,
          subtotal: centsToMoney(subtotalCents),
          discount: centsToMoney(discountCents),
          tax: centsToMoney(taxCents),
          grandTotal: centsToMoney(grandTotalCents),
          idempotencyKey,
          requestHash,
        });
        await sale.save({ session });

        for (const line of lines) {
          const updatedProduct = await this.productModel
            .findOneAndUpdate(
              {
                _id: line.product._id,
                shopId,
                stockQuantity: { $gte: line.item.quantity },
              },
              { $inc: { stockQuantity: -line.item.quantity } },
              { new: true, session },
            )
            .exec();
          if (!updatedProduct) {
            throw new ConflictException(
              `Insufficient stock for ${line.product.productName}`,
            );
          }

          await new this.saleItemModel({
            saleId: sale._id,
            productId: line.product._id,
            productName: line.product.productName,
            quantity: line.item.quantity,
            unitPrice: centsToMoney(line.unitPriceCents),
            lineTotal: centsToMoney(line.lineTotalCents),
          }).save({ session });

          await new this.stockMovementModel({
            productId: line.product._id,
            adminId,
            movementType: 'SALE',
            quantityChange: -line.item.quantity,
            note: `Invoice ${invoiceNumber}`,
          }).save({ session });
        }

        response = await this.toResponse(sale, session);
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        const existingSale = await this.saleModel
          .findOne({ shopId, idempotencyKey })
          .exec();
        if (existingSale) {
          if (existingSale.requestHash !== requestHash) {
            throw new ConflictException(
              'Idempotency key was already used for a different request',
            );
          }
          return this.toResponse(existingSale);
        }
      }
      throw error;
    } finally {
      await session.endSession();
    }

    if (!response) {
      throw new ConflictException('Sale transaction did not complete');
    }
    return response;
  }

  private async toResponse(
    sale: HydratedDocument<Sale>,
    session?: ClientSession,
  ): Promise<SaleResponse> {
    const saleItems = await this.saleItemModel
      .find({ saleId: sale._id })
      .sort({ _id: 1 })
      .session(session ?? null)
      .exec();

    return {
      saleId: sale._id.toString(),
      invoiceNumber: sale.invoiceNumber,
      subtotal: sale.subtotal.toString(),
      discount: sale.discount.toString(),
      tax: sale.tax.toString(),
      grandTotal: sale.grandTotal.toString(),
      items: saleItems.map((item) => ({
        productId: item.productId.toString(),
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: item.unitPrice.toString(),
        lineTotal: item.lineTotal.toString(),
      })),
    };
  }
}

export interface SaleResponse {
  saleId: string;
  invoiceNumber: string;
  subtotal: string;
  discount: string;
  tax: string;
  grandTotal: string;
  items: Array<{
    productId: string;
    productName: string;
    quantity: number;
    unitPrice: string;
    lineTotal: string;
  }>;
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000
  );
}
