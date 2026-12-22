import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { InventoryService } from './inventory.service.js';

@Controller()
@UseGuards(JwtAuthGuard)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Post('categories')
  createCategory(
    @Body() createCategoryDto: CreateCategoryDto,
    @Req() request: Request,
  ) {
    return this.inventoryService.createCategory(
      createCategoryDto,
      request.admin!,
    );
  }

  @Get('categories')
  listCategories(@Req() request: Request) {
    return this.inventoryService.listCategories(request.admin!);
  }

  @Post('products')
  createProduct(
    @Body() createProductDto: CreateProductDto,
    @Req() request: Request,
  ) {
    return this.inventoryService.createProduct(
      createProductDto,
      request.admin!,
    );
  }

  @Get('products')
  listProducts(@Req() request: Request) {
    return this.inventoryService.listProducts(request.admin!);
  }
}
