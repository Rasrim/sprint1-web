import { ConflictException } from '@nestjs/common';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { compare } from 'bcryptjs';
import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Shop } from './schemas/shop.schema.js';
import { User } from './schemas/user.schema.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  let service: UsersService;
  const shopModel = { create: vi.fn() };
  const userModel = { exists: vi.fn(), create: vi.fn() };
  const session = {
    withTransaction: vi.fn(),
    endSession: vi.fn(),
  };
  const connection = {
    startSession: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    userModel.exists.mockResolvedValue(null);
    session.withTransaction.mockImplementation(
      async (callback: () => Promise<unknown>) => callback(),
    );
    session.endSession.mockResolvedValue(undefined);
    connection.startSession.mockResolvedValue(session);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getModelToken(User.name), useValue: userModel },
        { provide: getModelToken(Shop.name), useValue: shopModel },
        { provide: getConnectionToken(), useValue: connection },
      ],
    }).compile();
    service = module.get<UsersService>(UsersService);
  });

  it('creates the shop and admin transactionally and returns no password', async () => {
    const shopId = new Types.ObjectId();
    const adminId = new Types.ObjectId();
    shopModel.create.mockResolvedValue([{ _id: shopId }]);
    userModel.create.mockResolvedValue([
      {
        _id: adminId,
        shopId,
        name: 'Shop Admin',
        email: 'admin@example.com',
        password: 'hashed-password',
      },
    ]);

    const response = await service.register({
      shopName: 'Smart Hardware',
      name: 'Shop Admin',
      email: 'ADMIN@example.com',
      password: 'strong-password',
    });

    const [createdAdmin] = userModel.create.mock.calls[0][0];
    expect(session.withTransaction).toHaveBeenCalledOnce();
    expect(shopModel.create.mock.calls[0][1]).toEqual({ session });
    expect(userModel.create.mock.calls[0][1]).toEqual({ session });
    expect(createdAdmin.email).toBe('admin@example.com');
    expect(await compare('strong-password', createdAdmin.password)).toBe(true);
    expect(response).not.toHaveProperty('password');
    expect(session.endSession).toHaveBeenCalledOnce();
  });

  it('turns a duplicate email index violation into a conflict', async () => {
    shopModel.create.mockRejectedValue({ code: 11000 });

    await expect(
      service.register({
        shopName: 'Smart Hardware',
        name: 'Shop Admin',
        email: 'admin@example.com',
        password: 'strong-password',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(session.endSession).toHaveBeenCalledOnce();
  });

  it('rejects an email that already exists before starting a transaction', async () => {
    userModel.exists.mockResolvedValue({ _id: new Types.ObjectId() });

    await expect(
      service.register({
        shopName: 'Smart Hardware',
        name: 'Shop Admin',
        email: 'admin@example.com',
        password: 'strong-password',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(shopModel.create).not.toHaveBeenCalled();
    expect(connection.startSession).not.toHaveBeenCalled();
  });
});
