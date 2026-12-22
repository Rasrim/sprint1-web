import 'dotenv/config';
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { InventoryModule } from './inventory/inventory.module.js';
import { PostmanDemoModule } from './postman-demo/postman-demo.module.js';
import { SalesModule } from './sales/sales.module.js';
import { UsersModule } from './users/users.module.js';

const featureModules =
  process.env.POSTMAN_DEMO_IN_MEMORY === 'true'
    ? [PostmanDemoModule]
    : [
        MongooseModule.forRoot(
          process.env.MONGODB_URI ??
            'mongodb+srv://sigdelras47_db_user:n9QisjqN9trdn6z2@cluster0.tqude7v.mongodb.net/smartbill?retryWrites=false'
        ),
        UsersModule,
        InventoryModule,
        SalesModule,
      ];

@Module({
  imports: featureModules,
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
