import { Injectable } from '@nestjs/common';
import { Prisma, type Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import type {
  CreateUserDto,
  ListUsersQueryDto,
  UpdateUserDto,
} from './dto/users.dto';
import { normalizeEmail } from './dto/users.dto';
import { usersErrors } from './users.errors';

/** Las credenciales de Better Auth usan bcrypt costo 12 (ver auth/config.ts). */
const BCRYPT_ROUNDS = 12;

const SUPERADMIN: Role = 'SUPERADMIN';

/**
 * Fila pública de una cuenta. Nunca se expone el hash de credenciales ni las
 * relaciones de auth.
 */
const userRowSelect = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  isActive: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListUsersQueryDto) {
    const { page, limit, search, role, isActive } = query;

    const where: Prisma.UserWhereInput = {
      ...(role !== undefined ? { role } : {}),
      ...(isActive !== undefined ? { isActive } : {}),
      ...(search
        ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' } },
              { fullName: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: userRowSelect,
        // `id` desempata para que la paginación sea estable cuando dos cuentas
        // comparten milisegundo de creación.
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return { data, total, page, limit };
  }

  /**
   * Crea la cuenta y su credencial en la misma transacción: un `User` sin
   * `Account` no podría iniciar sesión y una `Account` sin `User` sería
   * huérfana.
   */
  async create(dto: CreateUserDto) {
    const email = normalizeEmail(dto.email);
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email,
            fullName: dto.fullName.trim(),
            role: dto.role,
          },
          select: userRowSelect,
        });

        // Mismo formato que `prisma/seed-dev-users.ts`: Better Auth guarda la
        // contraseña en `Account`, con `accountId` igual al id del usuario.
        await tx.account.create({
          data: {
            userId: user.id,
            providerId: 'credential',
            accountId: user.id,
            password: passwordHash,
          },
        });

        return user;
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw usersErrors.emailTaken();
      }
      throw error;
    }
  }

  /**
   * Actualiza nombre, rol o estado. No hay borrado físico: desactivar es
   * `isActive = false`.
   *
   * El lock, la lectura del objetivo, las invariantes y la escritura viven en
   * la misma transacción: ver `lockActiveSuperadmins`.
   */
  async update(id: string, dto: UpdateUserDto, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockActiveSuperadmins(tx);

      const target = await tx.user.findUnique({
        where: { id },
        select: { id: true, role: true, isActive: true },
      });

      if (!target) {
        throw usersErrors.notFound();
      }

      if (this.wouldHarmSelf(target, dto, actorId)) {
        throw usersErrors.cannotModifySelf();
      }

      if (this.losesActiveSuperadmin(target, dto)) {
        await this.assertAnotherActiveSuperadminRemains(tx);
      }

      return tx.user.update({
        where: { id },
        data: {
          ...(dto.fullName !== undefined
            ? { fullName: dto.fullName.trim() }
            : {}),
          ...(dto.role !== undefined ? { role: dto.role } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
        select: userRowSelect,
      });
    });
  }

  /**
   * Toma el lock de las cuentas SUPERADMIN activas como **primera sentencia**
   * de la transacción interactiva.
   *
   * `findUnique` + `count(SUPERADMIN activo)` + escritura bajo `read committed`
   * es un write skew: dos degradaciones de dos SUPERADMIN distintos leen
   * `count = 2`, escriben filas distintas y ambas confirman, dejando al sistema
   * sin ningún SUPERADMIN activo. No hay una fila padre que lockear (a
   * diferencia de `MerchantStaff` con `CoffeeShop`), así que se lockean las
   * filas del conjunto protegido: la segunda transacción espera el commit de la
   * primera y su conteo ya ve el estado nuevo.
   *
   * `ORDER BY id` fija el orden de adquisición de locks para que dos
   * transacciones con conjuntos solapados no puedan abrazarse.
   */
  private async lockActiveSuperadmins(
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "User"
      WHERE role = 'SUPERADMIN' AND "isActive" = true
      ORDER BY id
      FOR UPDATE
    `;
  }

  /** Ninguna operación puede dejar el sistema sin ningún SUPERADMIN activo. */
  private async assertAnotherActiveSuperadminRemains(
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const activeSuperadmins = await tx.user.count({
      where: { role: SUPERADMIN, isActive: true },
    });

    if (activeSuperadmins <= 1) {
      throw usersErrors.lastSuperadminProtected();
    }
  }

  /**
   * Un SUPERADMIN no puede desactivarse ni quitarse el rol a sí mismo: se
   * quedaría fuera del panel y nadie podría revertirlo desde la API.
   */
  private wouldHarmSelf(
    target: { id: string; role: Role; isActive: boolean },
    dto: UpdateUserDto,
    actorId: string,
  ): boolean {
    if (target.id !== actorId) {
      return false;
    }

    const deactivates = dto.isActive === false;
    const removesSuperadmin =
      target.role === SUPERADMIN &&
      dto.role !== undefined &&
      dto.role !== SUPERADMIN;

    return deactivates || removesSuperadmin;
  }

  /** La cuenta es hoy un SUPERADMIN activo y el cambio se lo quita. */
  private losesActiveSuperadmin(
    target: { role: Role; isActive: boolean },
    dto: UpdateUserDto,
  ): boolean {
    if (target.role !== SUPERADMIN || !target.isActive) {
      return false;
    }

    const demoted = dto.role !== undefined && dto.role !== SUPERADMIN;
    const deactivated = dto.isActive === false;

    return demoted || deactivated;
  }
}
