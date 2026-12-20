import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import type {
  CreateUserDto,
  ListUsersQueryDto,
  UpdateUserDto,
} from './dto/users.dto';
import {
  createUserSchema,
  listUsersQuerySchema,
  updateUserSchema,
} from './dto/users.dto';
import { UsersService } from './users.service';

/**
 * Administración de cuentas desde el panel.
 *
 * `User.role` es un rol de cuenta (`USER` | `SUPERADMIN`), así que toda la
 * administración es exclusiva de `SUPERADMIN`: `USER`, `OWNER`, `MANAGER` y
 * `STAFF` reciben `403`. Las membresías de comercio (`MerchantStaff`) no se
 * tocan desde acá: son dominio de `merchants/staff`.
 */
@Controller('admin/users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SUPERADMIN')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  async list(
    @Query(new ZodValidationPipe(listUsersQuerySchema))
    query: ListUsersQueryDto,
  ) {
    return this.usersService.list(query);
  }

  @Post()
  async create(
    @Body(new ZodValidationPipe(createUserSchema)) dto: CreateUserDto,
  ) {
    return this.usersService.create(dto);
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateUserSchema)) dto: UpdateUserDto,
    @CurrentUser('id') actorId: string,
  ) {
    return this.usersService.update(id, dto, actorId);
  }
}
