import { PrismaClient, type Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { Pool } from 'pg';
import { DomainException } from '../../src/common/errors/domain.exception';
import { PrismaService } from '../../src/prisma/prisma.service';
import { UsersService } from '../../src/users/users.service';
import { createTestPrisma, truncateAll, uniqueSuffix } from './helpers';

const PASSWORD = 'secreto123';

interface DomainErrorBody {
  statusCode: number;
  code: string;
  message: string;
}

async function errorOf(promise: Promise<unknown>): Promise<DomainException> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(DomainException);
    return error as DomainException;
  }

  throw new Error('se esperaba un error de dominio');
}

function bodyOf(error: DomainException): DomainErrorBody {
  return error.getResponse() as DomainErrorBody;
}

/**
 * Barrera de partes: cada `await arrival()` espera a que las N transacciones
 * hayan entrado. Se coloca como primera sentencia del callback, antes de
 * cualquier lock, así nunca puede producir un abrazo mortal con la corrección:
 * un lock tomado adentro impediría que el otro llegue y la prueba colgaría en
 * lugar de medir la carrera.
 */
function createBarrier(parties: number): () => Promise<void> {
  let arrived = 0;
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });

  return async () => {
    arrived += 1;

    if (arrived >= parties) {
      release();
    }

    await gate;
  };
}

describe('Administración de usuarios (S2, S4, S6)', () => {
  let prisma: PrismaClient;
  let pool: Pool;
  let service: UsersService;

  beforeAll(() => {
    const test = createTestPrisma();
    prisma = test.prisma;
    pool = test.pool;
    service = new UsersService(prisma as unknown as PrismaService);
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await pool.end();
  });

  beforeEach(async () => {
    await truncateAll(prisma);
  });

  function emailFor(name: string): string {
    return `${name.toLowerCase().replace(/\s+/g, '-')}-${uniqueSuffix()}@cofi.test`;
  }

  function createUser(
    name: string,
    options: {
      role?: Role;
      isActive?: boolean;
      createdAt?: Date;
    } = {},
  ) {
    return prisma.user.create({
      data: {
        email: emailFor(name),
        fullName: `${name} de prueba`,
        role: options.role ?? 'USER',
        isActive: options.isActive ?? true,
        ...(options.createdAt ? { createdAt: options.createdAt } : {}),
      },
    });
  }

  async function activeSuperadminCount(): Promise<number> {
    return prisma.user.count({
      where: { role: 'SUPERADMIN', isActive: true },
    });
  }

  describe('alta con credencial (S4)', () => {
    it('stores the credential as a credential Account with bcrypt cost 12', async () => {
      const email = emailFor('Nueva');
      const created = await service.create({
        email,
        fullName: 'Nueva Persona',
        role: 'USER',
        password: PASSWORD,
      });

      expect(created).toEqual({
        id: expect.any(String),
        email,
        fullName: 'Nueva Persona',
        role: 'USER',
        isActive: true,
        createdAt: expect.any(Date),
      });
      expect(Object.keys(created)).not.toContain('password');

      const account = await prisma.account.findUniqueOrThrow({
        where: {
          providerId_accountId: {
            providerId: 'credential',
            accountId: created.id,
          },
        },
      });

      expect(account.userId).toBe(created.id);
      expect(account.password).toMatch(/^\$2[aby]\$12\$/);
      expect(await bcrypt.compare(PASSWORD, account.password!)).toBe(true);
      expect(await bcrypt.compare('otra-clave', account.password!)).toBe(false);
    });

    it('normalises the email before storing it', async () => {
      const suffix = uniqueSuffix();
      const created = await service.create({
        email: `  Nueva-${suffix}@Cofi.TEST  `,
        fullName: 'Nueva Persona',
        role: 'USER',
        password: PASSWORD,
      });

      expect(created.email).toBe(`nueva-${suffix}@cofi.test`);
    });

    it('refuses a duplicate email without creating an orphan account', async () => {
      const first = await service.create({
        email: `ana-${uniqueSuffix()}@cofi.test`,
        fullName: 'Ana',
        role: 'USER',
        password: PASSWORD,
      });

      const error = await errorOf(
        service.create({
          // El mismo correo con otras mayúsculas y espacios.
          email: `  ${first.email.toUpperCase()}  `,
          fullName: 'Otra Ana',
          role: 'SUPERADMIN',
          password: PASSWORD,
        }),
      );

      expect(error.getStatus()).toBe(409);
      expect(bodyOf(error).code).toBe('USER_EMAIL_TAKEN');

      await expect(prisma.user.count()).resolves.toBe(1);
      await expect(prisma.account.count()).resolves.toBe(1);
    });
  });

  describe('listado con filtros y paginación (S2)', () => {
    it('returns the newest first with page, limit and total', async () => {
      const oldest = await createUser('Vieja', {
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      });
      const middle = await createUser('Media', {
        createdAt: new Date('2026-01-02T00:00:00.000Z'),
      });
      const newest = await createUser('Nueva', {
        createdAt: new Date('2026-01-03T00:00:00.000Z'),
      });

      const firstPage = await service.list({ page: 1, limit: 2 });

      expect(firstPage.total).toBe(3);
      expect(firstPage.page).toBe(1);
      expect(firstPage.limit).toBe(2);
      expect(firstPage.data.map((row) => row.id)).toEqual([
        newest.id,
        middle.id,
      ]);

      const secondPage = await service.list({ page: 2, limit: 2 });

      expect(secondPage.total).toBe(3);
      expect(secondPage.data.map((row) => row.id)).toEqual([oldest.id]);
      expect(Object.keys(secondPage.data[0])).toEqual([
        'id',
        'email',
        'fullName',
        'role',
        'isActive',
        'createdAt',
      ]);
    });

    it('searches by email or full name ignoring case', async () => {
      const matchEmail = await prisma.user.create({
        data: {
          email: `Buscado-${uniqueSuffix()}@cofi.test`,
          fullName: 'Persona Cualquiera',
        },
      });
      const matchName = await prisma.user.create({
        data: {
          email: emailFor('otro'),
          fullName: 'Carlos BUSCADO',
        },
      });
      await prisma.user.create({
        data: { email: emailFor('ajeno'), fullName: 'Ajeno' },
      });

      const byEmail = await service.list({
        page: 1,
        limit: 20,
        search: 'buscado-',
      });
      expect(byEmail.total).toBe(1);
      expect(byEmail.data[0].id).toBe(matchEmail.id);

      const byName = await service.list({
        page: 1,
        limit: 20,
        search: 'buscado',
      });
      expect(byName.total).toBe(2);
      expect(byName.data.map((row) => row.id).sort()).toEqual(
        [matchEmail.id, matchName.id].sort(),
      );
    });

    it('filters by role and isActive, combined with the search', async () => {
      const inactiveSuperadmin = await prisma.user.create({
        data: {
          email: `apagado-${uniqueSuffix()}@cofi.test`,
          fullName: 'Apagado',
          role: 'SUPERADMIN',
          isActive: false,
        },
      });
      const activeSuperadmin = await prisma.user.create({
        data: {
          email: `activo-${uniqueSuffix()}@cofi.test`,
          fullName: 'Activo',
          role: 'SUPERADMIN',
          isActive: true,
        },
      });
      await createUser('Simple');

      const byRole = await service.list({
        page: 1,
        limit: 20,
        role: 'SUPERADMIN',
      });
      expect(byRole.total).toBe(2);

      const inactive = await service.list({
        page: 1,
        limit: 20,
        isActive: false,
      });
      expect(inactive.total).toBe(1);
      expect(inactive.data[0].id).toBe(inactiveSuperadmin.id);

      const combined = await service.list({
        page: 1,
        limit: 20,
        search: 'activo',
        role: 'SUPERADMIN',
        isActive: true,
      });
      expect(combined.total).toBe(1);
      expect(combined.data[0].id).toBe(activeSuperadmin.id);
    });

    it('answers an empty page instead of an error when nothing matches', async () => {
      await createUser('Alguien');

      const result = await service.list({
        page: 1,
        limit: 20,
        search: `fantasma-${uniqueSuffix()}`,
      });

      expect(result).toEqual({ data: [], total: 0, page: 1, limit: 20 });
    });
  });

  describe('edición e invariantes (S6)', () => {
    it('updates name, role and deactivates without deleting the row', async () => {
      const target = await createUser('Objetivo');
      const supervisor = await createUser('Supervisor', {
        role: 'SUPERADMIN',
      });

      const updated = await service.update(
        target.id,
        { fullName: 'Objetivo Renombrado', role: 'SUPERADMIN' },
        supervisor.id,
      );
      expect(updated.fullName).toBe('Objetivo Renombrado');
      expect(updated.role).toBe('SUPERADMIN');
      expect(updated.isActive).toBe(true);

      const deactivated = await service.update(
        target.id,
        { isActive: false },
        supervisor.id,
      );
      expect(deactivated.isActive).toBe(false);

      const row = await prisma.user.findUniqueOrThrow({
        where: { id: target.id },
      });
      expect(row.isActive).toBe(false);
      await expect(prisma.user.count()).resolves.toBe(2);
    });

    it('answers USER_NOT_FOUND for an unknown id without writing', async () => {
      const existing = await createUser('Existente');

      for (const id of [`fantasma-${uniqueSuffix()}`, 'no-es-un-id']) {
        const error = await errorOf(
          service.update(id, { fullName: 'Nadie' }, 'actor-super'),
        );

        expect(error.getStatus()).toBe(404);
        expect(bodyOf(error).code).toBe('USER_NOT_FOUND');
      }

      const rows = await prisma.user.findMany();
      expect(rows).toHaveLength(1);
      expect(rows[0].id).toBe(existing.id);
      expect(rows[0].fullName).toBe('Existente de prueba');
    });

    it('refuses to demote the last active SUPERADMIN', async () => {
      const superadmin = await createUser('Único superadmin', {
        role: 'SUPERADMIN',
      });
      await createUser('Simple');

      const error = await errorOf(
        service.update(superadmin.id, { role: 'USER' }, 'actor-super'),
      );

      expect(error.getStatus()).toBe(409);
      expect(bodyOf(error).code).toBe('LAST_SUPERADMIN_PROTECTED');

      const row = await prisma.user.findUniqueOrThrow({
        where: { id: superadmin.id },
      });
      expect(row.role).toBe('SUPERADMIN');
      expect(row.isActive).toBe(true);
      await expect(activeSuperadminCount()).resolves.toBe(1);
    });

    it('refuses to deactivate the last active SUPERADMIN', async () => {
      const superadmin = await createUser('Único superadmin', {
        role: 'SUPERADMIN',
      });

      const error = await errorOf(
        service.update(superadmin.id, { isActive: false }, 'actor-super'),
      );

      expect(error.getStatus()).toBe(409);
      expect(bodyOf(error).code).toBe('LAST_SUPERADMIN_PROTECTED');

      const row = await prisma.user.findUniqueOrThrow({
        where: { id: superadmin.id },
      });
      expect(row.isActive).toBe(true);
      await expect(activeSuperadminCount()).resolves.toBe(1);
    });

    it('does not count an inactive SUPERADMIN as a remaining one', async () => {
      const inactive = await createUser('Apagado', {
        role: 'SUPERADMIN',
        isActive: false,
      });
      const active = await createUser('Activo', { role: 'SUPERADMIN' });

      const error = await errorOf(
        service.update(active.id, { role: 'USER' }, 'actor-super'),
      );

      expect(error.getStatus()).toBe(409);
      expect(bodyOf(error).code).toBe('LAST_SUPERADMIN_PROTECTED');

      await expect(activeSuperadminCount()).resolves.toBe(1);
      const rows = await prisma.user.findMany();
      expect(rows).toHaveLength(2);
      expect(rows.find((row) => row.id === inactive.id)?.isActive).toBe(false);
      expect(rows.find((row) => row.id === active.id)?.role).toBe('SUPERADMIN');
    });

    it('demotes or deactivates a SUPERADMIN while another active one remains', async () => {
      const first = await createUser('Primero', { role: 'SUPERADMIN' });
      const second = await createUser('Segundo', { role: 'SUPERADMIN' });
      const third = await createUser('Tercero', { role: 'SUPERADMIN' });

      const demoted = await service.update(
        first.id,
        { role: 'USER' },
        second.id,
      );
      expect(demoted.role).toBe('USER');

      const deactivated = await service.update(
        second.id,
        { isActive: false },
        third.id,
      );
      expect(deactivated.isActive).toBe(false);

      await expect(activeSuperadminCount()).resolves.toBe(1);
      const remaining = await prisma.user.findUniqueOrThrow({
        where: { id: third.id },
      });
      expect(remaining.role).toBe('SUPERADMIN');
      expect(remaining.isActive).toBe(true);
    });

    it('refuses to deactivate the acting account itself', async () => {
      const first = await createUser('Primero', { role: 'SUPERADMIN' });
      const second = await createUser('Segundo', { role: 'SUPERADMIN' });

      const error = await errorOf(
        service.update(first.id, { isActive: false }, first.id),
      );

      expect(error.getStatus()).toBe(409);
      expect(bodyOf(error).code).toBe('CANNOT_MODIFY_SELF');

      const row = await prisma.user.findUniqueOrThrow({
        where: { id: first.id },
      });
      expect(row.isActive).toBe(true);
      await expect(activeSuperadminCount()).resolves.toBe(2);
      expect(second.isActive).toBe(true);
    });

    it('refuses to remove SUPERADMIN from the acting account itself', async () => {
      const first = await createUser('Primero', { role: 'SUPERADMIN' });
      await createUser('Segundo', { role: 'SUPERADMIN' });

      const error = await errorOf(
        service.update(first.id, { role: 'USER' }, first.id),
      );

      expect(error.getStatus()).toBe(409);
      expect(bodyOf(error).code).toBe('CANNOT_MODIFY_SELF');

      const row = await prisma.user.findUniqueOrThrow({
        where: { id: first.id },
      });
      expect(row.role).toBe('SUPERADMIN');
      await expect(activeSuperadminCount()).resolves.toBe(2);
    });

    it('lets the acting account rename itself', async () => {
      const self = await createUser('Propio', { role: 'SUPERADMIN' });

      const updated = await service.update(
        self.id,
        { fullName: 'Propio Renombrado' },
        self.id,
      );

      expect(updated.fullName).toBe('Propio Renombrado');
      expect(updated.role).toBe('SUPERADMIN');
      expect(updated.isActive).toBe(true);
    });

    it('serialises two concurrent SUPERADMIN demotions', async () => {
      // Write skew clásico: sin lock, las dos transacciones cuentan 2
      // SUPERADMIN activos, cada una escribe su propia fila y el sistema queda
      // sin ningún SUPERADMIN activo.
      const iterations = 20;

      for (let iteration = 0; iteration < iterations; iteration += 1) {
        await truncateAll(prisma);
        const first = await createUser('Primero', { role: 'SUPERADMIN' });
        const second = await createUser('Segundo', { role: 'SUPERADMIN' });

        const arrival = createBarrier(2);
        const originalTransaction = prisma.$transaction.bind(prisma);
        const gated = Object.create(prisma) as PrismaClient;
        gated.$transaction = ((callback: unknown, options: unknown) =>
          originalTransaction(async (tx: unknown) => {
            await arrival();
            return (callback as (client: unknown) => unknown)(tx);
          }, options)) as typeof prisma.$transaction;

        const gatedService = new UsersService(
          gated as unknown as PrismaService,
        );

        const results = await Promise.allSettled([
          gatedService.update(first.id, { role: 'USER' }, second.id),
          gatedService.update(second.id, { role: 'USER' }, first.id),
        ]);

        const rejected = results.filter(
          (result) => result.status === 'rejected',
        );
        const fulfilled = results.filter(
          (result) => result.status === 'fulfilled',
        );

        expect({ iteration, fulfilled: fulfilled.length }).toEqual({
          iteration,
          fulfilled: 1,
        });
        expect(rejected).toHaveLength(1);

        const reason = rejected[0].reason;
        expect(reason).toBeInstanceOf(DomainException);
        expect(bodyOf(reason as DomainException).code).toBe(
          'LAST_SUPERADMIN_PROTECTED',
        );

        await expect(activeSuperadminCount()).resolves.toBe(1);
      }
    });
  });
});
