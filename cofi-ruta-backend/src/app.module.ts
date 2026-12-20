import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { PairingModule } from './pairing/pairing.module';
import { CafesModule } from './cafes/cafes.module';
import { GroupsModule } from './groups/groups.module';
import { MerchantsModule } from './merchants/merchants.module';
import { UsersModule } from './users/users.module';
import { CoffeeShopsModule } from './coffee-shops/coffee-shops.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    PairingModule,
    GroupsModule,
    CafesModule,
    MerchantsModule,
    UsersModule,
    CoffeeShopsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
