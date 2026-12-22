import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { compare, hash } from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Connection, HydratedDocument, Model } from 'mongoose';
import { LoginUserDto } from './dto/login-user.dto.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { Shop } from './schemas/shop.schema.js';
import { User } from './schemas/user.schema.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(Shop.name) private readonly shopModel: Model<Shop>,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  async register(createUserDto: CreateUserDto) {
    const email = createUserDto.email.trim().toLowerCase();
    if (await this.userModel.exists({ email })) {
      throw new ConflictException('An account with this email already exists');
    }

    const name = createUserDto.name.trim();
    const shopName = createUserDto.shopName?.trim() || `${name}'s Shop`;
    const password = await hash(createUserDto.password, 12);
    const session = await this.connection.startSession();
    let registeredUser: HydratedDocument<User> | undefined;

    try {
      await session.withTransaction(async () => {
        const [shop] = await this.shopModel.create(
          [
            {
              shopName,
              address: createUserDto.shopAddress?.trim(),
              phone: createUserDto.shopPhone?.trim(),
              email,
            },
          ],
          { session },
        );
        const [user] = await this.userModel.create(
          [
            {
              shopId: shop._id,
              name,
              email,
              password,
            },
          ],
          { session },
        );
        registeredUser = user;
      });
    } catch (error) {
      if (isDuplicateEmailError(error)) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      throw error;
    } finally {
      await session.endSession();
    }

    if (!registeredUser) {
      throw new InternalServerErrorException('Registration did not complete');
    }

    return {
      adminId: registeredUser._id.toString(),
      shopId: registeredUser.shopId.toString(),
      name: registeredUser.name,
      email: registeredUser.email,
    };
  }

  async login(loginUserDto: LoginUserDto) {
    const email = loginUserDto.email.trim().toLowerCase();
    const user = await this.userModel
      .findOne({ email })
      .select('+password')
      .exec();
    if (!user || !(await compare(loginUserDto.password, user.password))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) {
      throw new InternalServerErrorException(
        'JWT_SECRET must contain at least 32 characters',
      );
    }

    return {
      accessToken: jwt.sign(
        { adminId: user._id.toString(), shopId: user.shopId.toString() },
        secret,
        { expiresIn: '8h' },
      ),
      admin: {
        adminId: user._id.toString(),
        shopId: user.shopId.toString(),
        name: user.name,
        email: user.email,
      },
    };
  }
}

function isDuplicateEmailError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000
  );
}
