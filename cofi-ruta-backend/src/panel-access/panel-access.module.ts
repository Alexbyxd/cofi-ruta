import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { PanelAccessController } from './panel-access.controller';

@Module({
  imports: [PrismaModule],
  controllers: [PanelAccessController],
})
export class PanelAccessModule {}
