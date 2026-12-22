import { ConflictException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CreateCategoryDto } from '../inventory/dto/create-category.dto.js';
import { CreateProductDto } from '../inventory/dto/create-product.dto.js';
import { CreateSaleDto } from '../sales/dto/create-sale.dto.js';
import { LoginUserDto } from '../users/dto/login-user.dto.js';
import { CreateUserDto } from '../users/dto/create-user.dto.js';
import { PostmanDemoService } from './postman-demo.service.js';

describe('PostmanDemoService', () => {
  let service: PostmanDemoService;
  const originalJwtSecret = process.env.JWT_SECRET;

  beforeEach(() => {
    process.env.JWT_SECRET = 'postman-demo-test-secret-at-least-32-chars';
    service = new PostmanDemoService();
  });

  afterEach(() => {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  });

  it('supports registration, login, inventory, and idempotent sales in memory', async () => {
    const registration: CreateUserDto = {
      shopName: 'Smart Hardware',
      name: 'Shop Admin',
      email: 'admin@example.com',
      password: 'ChangeThisPassword123!',
    };
    const registered = await service.register(registration);
    const login: LoginUserDto = {
      email: registration.email,
      password: registration.password,
    };
    const session = await service.login(login);

    expect(registered.adminId).toBe(session.admin.adminId);
    expect(session.accessToken).toEqual(expect.any(String));

    const admin = {
      adminId: session.admin.adminId,
      shopId: session.admin.shopId,
    };
    const category = service.createCategory(
      { categoryName: 'Hardware' } satisfies CreateCategoryDto,
      admin,
    );
    const product = service.createProduct(
      {
        categoryId: category.categoryId,
        sku: 'POSTMAN-001',
        productName: 'Postman Test Hammer',
        costPrice: '10.00',
        sellingPrice: '19.99',
        stockQuantity: 2,
        lowStockThreshold: 1,
      } satisfies CreateProductDto,
      admin,
    );
    const saleRequest: CreateSaleDto = {
      items: [{ productId: product.productId, quantity: 1 }],
      discount: '0.00',
      tax: '0.00',
    };

    const sale = service.createSale(saleRequest, admin, 'sale-1');
    const replay = service.createSale(saleRequest, admin, 'sale-1');

    expect(sale).toEqual(replay);
    expect(sale.grandTotal).toBe('19.99');
    expect(service.listProducts(admin)[0].stockQuantity).toBe(1);
    expect(() =>
      service.createSale(
        {
          items: saleRequest.items,
          discount: '1.00',
          tax: saleRequest.tax,
        },
        admin,
        'sale-1',
      ),
    ).toThrow(ConflictException);
  });
});
