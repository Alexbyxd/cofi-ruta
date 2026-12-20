import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { CoffeeShopsController } from './coffee-shops.controller';
import { CoffeeShopsService } from './coffee-shops.service';

@Module({
  imports: [PrismaModule],
  controllers: [CoffeeShopsController],
  providers: [CoffeeShopsService],
  exports: [CoffeeShopsService],
})
export class CoffeeShopsModule {}
