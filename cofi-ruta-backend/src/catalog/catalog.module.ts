import { Module } from '@nestjs/common';
import { CafesService } from './catalog.service';
import { CafesController } from './catalog.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [CafesController],
  providers: [CafesService],
  exports: [CafesService],
})
export class CatalogModule {}
