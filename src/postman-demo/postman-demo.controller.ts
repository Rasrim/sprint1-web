import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateCategoryDto } from '../inventory/dto/create-category.dto.js';
import { CreateProductDto } from '../inventory/dto/create-product.dto.js';
import { CreateSaleDto } from '../sales/dto/create-sale.dto.js';
import { LoginUserDto } from '../users/dto/login-user.dto.js';
import { CreateUserDto } from '../users/dto/create-user.dto.js';
import { PostmanDemoService } from './postman-demo.service.js';

@Controller()
export class PostmanDemoController {
  constructor(private readonly demoService: PostmanDemoService) {}

  @Post('users/register')
  @HttpCode(HttpStatus.CREATED)
  register(@Body() createUserDto: CreateUserDto) {
    return this.demoService.register(createUserDto);
  }

  @Post('users/login')
  @HttpCode(HttpStatus.OK)
  login(@Body() loginUserDto: LoginUserDto) {
    return this.demoService.login(loginUserDto);
  }

  @Post('categories')
  @UseGuards(JwtAuthGuard)
  createCategory(
    @Body() createCategoryDto: CreateCategoryDto,
    @Req() request: Request,
  ) {
    return this.demoService.createCategory(
      createCategoryDto,
      request.admin!,
    );
  }

  @Get('categories')
  @UseGuards(JwtAuthGuard)
  listCategories(@Req() request: Request) {
    return this.demoService.listCategories(request.admin!);
  }

  @Post('products')
  @UseGuards(JwtAuthGuard)
  createProduct(
    @Body() createProductDto: CreateProductDto,
    @Req() request: Request,
  ) {
    return this.demoService.createProduct(createProductDto, request.admin!);
  }

  @Get('products')
  @UseGuards(JwtAuthGuard)
  listProducts(@Req() request: Request) {
    return this.demoService.listProducts(request.admin!);
  }

  @Post('sales')
  @UseGuards(JwtAuthGuard)
  createSale(
    @Body() createSaleDto: CreateSaleDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() request: Request,
  ) {
    if (!idempotencyKey || idempotencyKey.length > 128) {
      throw new BadRequestException(
        'Idempotency-Key header is required and must be at most 128 characters',
      );
    }
    return this.demoService.createSale(
      createSaleDto,
      request.admin!,
      idempotencyKey,
    );
  }
}
