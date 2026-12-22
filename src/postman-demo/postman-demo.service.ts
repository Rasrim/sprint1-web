import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { compare, hash } from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { AuthenticatedAdmin } from '../auth/authenticated-admin.js';
import { CreateCategoryDto } from '../inventory/dto/create-category.dto.js';
import { CreateProductDto } from '../inventory/dto/create-product.dto.js';
import { CreateSaleDto } from '../sales/dto/create-sale.dto.js';
import { centsToMoney, moneyToCents } from '../sales/money.js';
import { LoginUserDto } from '../users/dto/login-user.dto.js';
import { CreateUserDto } from '../users/dto/create-user.dto.js';

interface DemoUser {
  adminId: string;
  shopId: string;
  name: string;
  email: string;
  passwordHash: string;
}

interface DemoCategory {
  categoryId: string;
  shopId: string;
  categoryName: string;
}

interface DemoProduct {
  productId: string;
  shopId: string;
  categoryId: string;
  supplierId: string | null;
  sku: string;
  productName: string;
  costPrice: string;
  sellingPrice: string;
  stockQuantity: number;
  lowStockThreshold: number;
}

export interface DemoSaleResponse {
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

@Injectable()
export class PostmanDemoService {
  private readonly usersByEmail = new Map<string, DemoUser>();
  private readonly categories = new Map<string, DemoCategory>();
  private readonly products = new Map<string, DemoProduct>();
  private readonly salesByIdempotencyKey = new Map<
    string,
    { requestHash: string; response: DemoSaleResponse }
  >();

  async register(createUserDto: CreateUserDto) {
    const email = createUserDto.email.trim().toLowerCase();
    if (this.usersByEmail.has(email)) {
      throw new ConflictException('An account with this email already exists');
    }

    const name = createUserDto.name.trim();
    const user: DemoUser = {
      adminId: newId(),
      shopId: newId(),
      name,
      email,
      passwordHash: await hash(createUserDto.password, 12),
    };
    this.usersByEmail.set(email, user);

    return {
      adminId: user.adminId,
      shopId: user.shopId,
      name: user.name,
      email: user.email,
    };
  }

  async login(loginUserDto: LoginUserDto) {
    const email = loginUserDto.email.trim().toLowerCase();
    const user = this.usersByEmail.get(email);
    if (!user || !(await compare(loginUserDto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return {
      accessToken: jwt.sign(
        { adminId: user.adminId, shopId: user.shopId },
        this.getJwtSecret(),
        { expiresIn: '8h' },
      ),
      admin: {
        adminId: user.adminId,
        shopId: user.shopId,
        name: user.name,
        email: user.email,
      },
    };
  }

  createCategory(
    createCategoryDto: CreateCategoryDto,
    admin: AuthenticatedAdmin,
  ) {
    const categoryName = createCategoryDto.categoryName.trim();
    const exists = [...this.categories.values()].some(
      (category) =>
        category.shopId === admin.shopId &&
        category.categoryName === categoryName,
    );
    if (exists) {
      throw new ConflictException(
        'A category with this name already exists in this shop',
      );
    }

    const category: DemoCategory = {
      categoryId: newId(),
      shopId: admin.shopId,
      categoryName,
    };
    this.categories.set(category.categoryId, category);
    return {
      categoryId: category.categoryId,
      categoryName: category.categoryName,
    };
  }

  listCategories(admin: AuthenticatedAdmin) {
    return [...this.categories.values()]
      .filter((category) => category.shopId === admin.shopId)
      .sort((left, right) =>
        left.categoryName.localeCompare(right.categoryName),
      )
      .map(({ categoryId, categoryName }) => ({ categoryId, categoryName }));
  }

  createProduct(
    createProductDto: CreateProductDto,
    admin: AuthenticatedAdmin,
  ) {
    const category = this.categories.get(createProductDto.categoryId);
    if (!category || category.shopId !== admin.shopId) {
      throw new NotFoundException('Category not found in this shop');
    }
    if (createProductDto.supplierId) {
      throw new NotFoundException('Supplier not found in this shop');
    }

    const sku = createProductDto.sku.trim();
    const exists = [...this.products.values()].some(
      (product) => product.shopId === admin.shopId && product.sku === sku,
    );
    if (exists) {
      throw new ConflictException('A product with this SKU already exists');
    }

    const product: DemoProduct = {
      productId: newId(),
      shopId: admin.shopId,
      categoryId: category.categoryId,
      supplierId: null,
      sku,
      productName: createProductDto.productName.trim(),
      costPrice: createProductDto.costPrice,
      sellingPrice: createProductDto.sellingPrice,
      stockQuantity: createProductDto.stockQuantity,
      lowStockThreshold: createProductDto.lowStockThreshold,
    };
    this.products.set(product.productId, product);
    return toProductResponse(product);
  }

  listProducts(admin: AuthenticatedAdmin) {
    return [...this.products.values()]
      .filter((product) => product.shopId === admin.shopId)
      .sort((left, right) => left.productName.localeCompare(right.productName))
      .slice(0, 200)
      .map(toProductResponse);
  }

  createSale(
    createSaleDto: CreateSaleDto,
    admin: AuthenticatedAdmin,
    idempotencyKey: string,
  ): DemoSaleResponse {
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

    const discountCents = moneyToCents(createSaleDto.discount ?? '0');
    const taxCents = moneyToCents(createSaleDto.tax ?? '0');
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
    const saleKey = `${admin.shopId}:${idempotencyKey}`;
    const previousSale = this.salesByIdempotencyKey.get(saleKey);
    if (previousSale) {
      if (previousSale.requestHash !== requestHash) {
        throw new ConflictException(
          'Idempotency key was already used for a different request',
        );
      }
      return previousSale.response;
    }
    if (createSaleDto.customerId) {
      throw new NotFoundException('Customer not found in this shop');
    }

    const lines = items.map((item) => {
      const product = this.products.get(item.productId);
      if (!product || product.shopId !== admin.shopId) {
        throw new NotFoundException(
          'One or more products were not found in this shop',
        );
      }
      if (product.stockQuantity < item.quantity) {
        throw new ConflictException(
          `Insufficient stock for ${product.productName}`,
        );
      }
      const unitPriceCents = moneyToCents(product.sellingPrice);
      return {
        item,
        product,
        unitPriceCents,
        lineTotalCents: unitPriceCents * BigInt(item.quantity),
      };
    });
    const subtotalCents = lines.reduce(
      (total, line) => total + line.lineTotalCents,
      0n,
    );
    if (discountCents > subtotalCents) {
      throw new BadRequestException(
        'Discount cannot exceed the invoice subtotal',
      );
    }

    const response: DemoSaleResponse = {
      saleId: newId(),
      invoiceNumber: `SB-${randomUUID().toUpperCase()}`,
      subtotal: centsToMoney(subtotalCents),
      discount: centsToMoney(discountCents),
      tax: centsToMoney(taxCents),
      grandTotal: centsToMoney(subtotalCents - discountCents + taxCents),
      items: lines.map((line) => ({
        productId: line.product.productId,
        productName: line.product.productName,
        quantity: line.item.quantity,
        unitPrice: centsToMoney(line.unitPriceCents),
        lineTotal: centsToMoney(line.lineTotalCents),
      })),
    };

    for (const line of lines) {
      line.product.stockQuantity -= line.item.quantity;
    }
    this.salesByIdempotencyKey.set(saleKey, { requestHash, response });
    return response;
  }

  private getJwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) {
      throw new InternalServerErrorException(
        'JWT_SECRET must contain at least 32 characters',
      );
    }
    return secret;
  }
}

function newId() {
  return randomBytes(12).toString('hex');
}

function toProductResponse(product: DemoProduct) {
  return {
    productId: product.productId,
    categoryId: product.categoryId,
    supplierId: product.supplierId,
    sku: product.sku,
    productName: product.productName,
    costPrice: product.costPrice,
    sellingPrice: product.sellingPrice,
    stockQuantity: product.stockQuantity,
    lowStockThreshold: product.lowStockThreshold,
  };
}
