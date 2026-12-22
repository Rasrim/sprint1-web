import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PostmanDemoController } from './postman-demo.controller.js';
import { PostmanDemoService } from './postman-demo.service.js';

@Module({
  controllers: [PostmanDemoController],
  providers: [JwtAuthGuard, PostmanDemoService],
})
export class PostmanDemoModule {}
