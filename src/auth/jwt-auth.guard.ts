import {
  CanActivate,
  ExecutionContext,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import jwt from 'jsonwebtoken';
import type { Request } from 'express';
import { AuthenticatedAdmin } from './authenticated-admin.js';

declare module 'express-serve-static-core' {
  interface Request {
    admin?: AuthenticatedAdmin;
  }
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Authentication required');
    }

    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) {
      throw new InternalServerErrorException(
        'JWT_SECRET must contain at least 32 characters',
      );
    }

    try {
      const payload = jwt.verify(token, secret);
      if (
        typeof payload === 'string' ||
        typeof payload.adminId !== 'string' ||
        typeof payload.shopId !== 'string'
      ) {
        throw new UnauthorizedException('Invalid authentication token');
      }

      request.admin = {
        adminId: payload.adminId,
        shopId: payload.shopId,
      };
      return true;
    } catch {
      throw new UnauthorizedException(
        'Invalid or expired authentication token',
      );
    }
  }
}
