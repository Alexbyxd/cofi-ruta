import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CoffeeShopsService } from './coffee-shops.service';
import type {
  CreateCoffeeShopDto,
  CreateMenuItemDto,
  ListCoffeeShopsQueryDto,
  ReplaceOpeningHoursDto,
  UpdateCoffeeShopDto,
  UpdateMenuItemDto,
} from './dto/coffee-shops.dto';
import {
  createCoffeeShopSchema,
  createMenuItemSchema,
  listCoffeeShopsQuerySchema,
  openingHoursSchema,
  updateCoffeeShopSchema,
  updateMenuItemSchema,
} from './dto/coffee-shops.dto';

/**
 * Administración de cafeterías, horarios y menú.
 *
 * `RolesGuard` deja pasar a `SUPERADMIN` o a cualquier `OWNER` de comercio;
 * `MANAGER`, `STAFF` y `USER` reciben `403`. La pertenencia del `OWNER` a la
 * cafetería concreta y el cambio de `status` se resuelven en el servicio con el
 * actor de la sesión, nunca con un parámetro del cliente.
 */
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CoffeeShopsController {
  constructor(private readonly coffeeShopsService: CoffeeShopsService) {}

  @Get('coffee-shops')
  @Roles('SUPERADMIN', 'OWNER')
  async list(
    @Query(new ZodValidationPipe(listCoffeeShopsQuerySchema))
    query: ListCoffeeShopsQueryDto,
    @CurrentUser('id') actorId: string,
    @CurrentUser('role') actorRole: string,
  ) {
    return this.coffeeShopsService.list(query, actorId, actorRole);
  }

  @Get('categories')
  @Roles('SUPERADMIN', 'OWNER')
  async listCategories() {
    return this.coffeeShopsService.listCategories();
  }

  @Get('coffee-shops/:id')
  @Roles('SUPERADMIN', 'OWNER')
  async getOne(
    @Param('id') id: string,
    @CurrentUser('id') actorId: string,
    @CurrentUser('role') actorRole: string,
  ) {
    return this.coffeeShopsService.getById(id, actorId, actorRole);
  }

  @Post('coffee-shops')
  @Roles('SUPERADMIN')
  async create(
    @Body(new ZodValidationPipe(createCoffeeShopSchema))
    dto: CreateCoffeeShopDto,
  ) {
    return this.coffeeShopsService.create(dto);
  }

  @Patch('coffee-shops/:id')
  @Roles('SUPERADMIN', 'OWNER')
  async update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateCoffeeShopSchema))
    dto: UpdateCoffeeShopDto,
    @CurrentUser('id') actorId: string,
    @CurrentUser('role') actorRole: string,
  ) {
    return this.coffeeShopsService.update(id, dto, actorId, actorRole);
  }

  @Put('coffee-shops/:id/opening-hours')
  @Roles('SUPERADMIN', 'OWNER')
  async replaceOpeningHours(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(openingHoursSchema))
    dto: ReplaceOpeningHoursDto,
    @CurrentUser('id') actorId: string,
    @CurrentUser('role') actorRole: string,
  ) {
    return this.coffeeShopsService.replaceOpeningHours(
      id,
      dto,
      actorId,
      actorRole,
    );
  }

  @Post('coffee-shops/:id/menu')
  @Roles('SUPERADMIN', 'OWNER')
  async createMenuItem(
    @Param('id') coffeeShopId: string,
    @Body(new ZodValidationPipe(createMenuItemSchema))
    dto: CreateMenuItemDto,
    @CurrentUser('id') actorId: string,
    @CurrentUser('role') actorRole: string,
  ) {
    return this.coffeeShopsService.createMenuItem(
      coffeeShopId,
      dto,
      actorId,
      actorRole,
    );
  }

  @Patch('coffee-shops/:id/menu/:itemId')
  @Roles('SUPERADMIN', 'OWNER')
  async updateMenuItem(
    @Param('id') coffeeShopId: string,
    @Param('itemId') itemId: string,
    @Body(new ZodValidationPipe(updateMenuItemSchema))
    dto: UpdateMenuItemDto,
    @CurrentUser('id') actorId: string,
    @CurrentUser('role') actorRole: string,
  ) {
    return this.coffeeShopsService.updateMenuItem(
      coffeeShopId,
      itemId,
      dto,
      actorId,
      actorRole,
    );
  }

  @Delete('coffee-shops/:id/menu/:itemId')
  @Roles('SUPERADMIN', 'OWNER')
  async archiveMenuItem(
    @Param('id') coffeeShopId: string,
    @Param('itemId') itemId: string,
    @CurrentUser('id') actorId: string,
    @CurrentUser('role') actorRole: string,
  ) {
    return this.coffeeShopsService.archiveMenuItem(
      coffeeShopId,
      itemId,
      actorId,
      actorRole,
    );
  }
}
