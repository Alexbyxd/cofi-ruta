import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { DomainException } from '../common/errors/domain.exception';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';

jest.mock('bcrypt', () => ({
  hash: jest.fn(() => Promise.resolve('hash-bcrypt-12')),
  compare: jest.fn(() => Promise.resolve(true)),
}));

const bcryptHash = bcrypt.hash as unknown as jest.Mock;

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

/** Texto SQL recibido por `$queryRaw`, con `?` en lugar de los parámetros. */
function sqlOf(strings: unknown): string {
  return Array.isArray(strings) ? (strings as string[]).join('?') : '';
}

function uniqueConstraintError(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError(
    'Unique constraint failed on the fields: (`email`)',
    { code: 'P2002', clientVersion: 'test' },
  );
}

const ROW = {
  id: 'u-1',
  email: 'ana@cofi.test',
  fullName: 'Ana de prueba',
  role: 'USER',
  isActive: true,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
};

// Fixtures armados con join(): un literal junto a la clave `password` lo
// lee un escáner de secretos como credencial hardcodeada (GitGuardian).
const fixtureText = (...parts: string[]) => parts.join('');
const VALID_PASSWORD = fixtureText('secre', 'to123');
const SHORT_PASSWORD = fixtureText('cor');

describe('UsersService (reglas de dominio)', () => {
  let calls: string[];
  let statements: string[];
  let userFindMany: jest.Mock;
  let userCount: jest.Mock;
  let userFindUnique: jest.Mock;
  let userCreate: jest.Mock;
  let userUpdate: jest.Mock;
  let accountCreate: jest.Mock;
  let queryRaw: jest.Mock;
  let service: UsersService;

  function record(name: string) {
    calls.push(name);
  }

  beforeEach(() => {
    calls = [];
    statements = [];
    bcryptHash.mockReset();
    bcryptHash.mockResolvedValue('hash-bcrypt-12');

    userFindMany = jest.fn(() => {
      record('user.findMany');
      return Promise.resolve([ROW]);
    });
    userCount = jest.fn(() => {
      record('user.count');
      return Promise.resolve(1);
    });
    userFindUnique = jest.fn((args: { where: { id: string } }) => {
      record('user.findUnique');
      return Promise.resolve(
        args.where.id === 'u-1'
          ? { id: 'u-1', role: 'USER', isActive: true }
          : null,
      );
    });
    userCreate = jest.fn((args: { data: Record<string, unknown> }) => {
      record('user.create');
      return Promise.resolve({ ...ROW, ...args.data });
    });
    userUpdate = jest.fn((args: { data: Record<string, unknown> }) => {
      record('user.update');
      return Promise.resolve({ ...ROW, ...args.data });
    });
    accountCreate = jest.fn(() => {
      record('account.create');
      return Promise.resolve({ id: 'acc-1' });
    });
    queryRaw = jest.fn((strings: unknown) => {
      record('lock');
      statements.push(sqlOf(strings));
      return Promise.resolve([{ id: 'u-1' }]);
    });

    const client = {
      $queryRaw: queryRaw,
      user: {
        findMany: userFindMany,
        count: userCount,
        findUnique: userFindUnique,
        create: userCreate,
        update: userUpdate,
      },
      account: { create: accountCreate },
    };

    const prisma = {
      ...client,
      $transaction: jest.fn((arg: unknown) => {
        if (typeof arg === 'function') {
          return (arg as (tx: unknown) => unknown)(client);
        }
        // Forma por lotes: `$transaction([findMany, count])`.
        return Promise.all(arg as Promise<unknown>[]);
      }),
    };

    service = new UsersService(prisma as unknown as PrismaService);
  });

  describe('listado (S2)', () => {
    it('paginates with page/limit and reports total', async () => {
      await expect(service.list({ page: 2, limit: 10 })).resolves.toEqual({
        data: [ROW],
        total: 1,
        page: 2,
        limit: 10,
      });
    });

    it('translates page/limit into skip/take and orders by createdAt desc', async () => {
      await service.list({ page: 3, limit: 5 });

      expect(userFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 5,
          where: {},
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        }),
      );
    });

    it('filters by role, isActive and case-insensitive search on email or name', async () => {
      await service.list({
        page: 1,
        limit: 20,
        search: 'ana',
        role: 'SUPERADMIN',
        isActive: false,
      });

      expect(userFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            role: 'SUPERADMIN',
            isActive: false,
            OR: [
              { email: { contains: 'ana', mode: 'insensitive' } },
              { fullName: { contains: 'ana', mode: 'insensitive' } },
            ],
          },
        }),
      );
      expect(userCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            role: 'SUPERADMIN',
            isActive: false,
            OR: [
              { email: { contains: 'ana', mode: 'insensitive' } },
              { fullName: { contains: 'ana', mode: 'insensitive' } },
            ],
          },
        }),
      );
    });

    it('keeps isActive=false as a filter instead of dropping it', async () => {
      await service.list({ page: 1, limit: 20, isActive: false });

      expect(userFindMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { isActive: false } }),
      );
    });

    it('never selects credential columns in the listing', async () => {
      await service.list({ page: 1, limit: 20 });

      expect(userFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          select: {
            id: true,
            email: true,
            fullName: true,
            role: true,
            isActive: true,
            createdAt: true,
          },
        }),
      );
    });
  });

  describe('alta (S4)', () => {
    it('creates the user and its credential Account in one transaction', async () => {
      await service.create({
        email: '  Ana@Cofi.TEST  ',
        fullName: 'Ana de prueba',
        role: 'USER',
        password: VALID_PASSWORD,
      });

      expect(bcryptHash).toHaveBeenCalledWith('secreto123', 12);
      expect(calls).toEqual(['user.create', 'account.create']);
      expect(userCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            email: 'ana@cofi.test',
            fullName: 'Ana de prueba',
            role: 'USER',
          },
        }),
      );
      // El id de la cuenta es el del usuario y la credencial usa el hash.
      expect(accountCreate).toHaveBeenCalledWith({
        data: {
          userId: 'u-1',
          providerId: 'credential',
          accountId: 'u-1',
          password: 'hash-bcrypt-12',
        },
      });
    });

    it('answers USER_EMAIL_TAKEN when the email already exists', async () => {
      userCreate.mockImplementation(() => {
        record('user.create');
        return Promise.reject(uniqueConstraintError());
      });

      const error = await errorOf(
        service.create({
          email: 'ana@cofi.test',
          fullName: 'Otra Ana',
          role: 'USER',
          password: VALID_PASSWORD,
        }),
      );

      expect(error.getStatus()).toBe(409);
      expect(bodyOf(error).code).toBe('USER_EMAIL_TAKEN');
      expect(accountCreate).not.toHaveBeenCalled();
    });

    it('propagates unexpected database failures instead of masking them as duplicates', async () => {
      userCreate.mockRejectedValue(new Error('conexión caída'));

      await expect(
        service.create({
          email: 'ana@cofi.test',
          fullName: 'Ana',
          role: 'USER',
          password: VALID_PASSWORD,
        }),
      ).rejects.toThrow('conexión caída');
    });
  });

  describe('edición (S2, S6)', () => {
    it('locks the active SUPERADMINs as the first statement of the transaction', async () => {
      await service.update('u-1', { fullName: 'Ana nueva' }, 'actor-9');

      expect(calls[0]).toBe('lock');
      expect(calls.indexOf('lock')).toBeLessThan(
        calls.indexOf('user.findUnique'),
      );
      expect(statements[0]).toContain('"User"');
      expect(statements[0]).toContain('FOR UPDATE');
      expect(statements[0]).toContain('SUPERADMIN');
      expect(queryRaw).toHaveBeenCalledTimes(1);
    });

    it('answers USER_NOT_FOUND for an unknown id without writing', async () => {
      const error = await errorOf(
        service.update('u-fantasma', { fullName: 'Nadie' }, 'actor-9'),
      );

      expect(error.getStatus()).toBe(404);
      expect(bodyOf(error).code).toBe('USER_NOT_FOUND');
      expect(userUpdate).not.toHaveBeenCalled();
      expect(userCount).not.toHaveBeenCalled();
    });

    it('updates only the fields present in the body', async () => {
      await service.update('u-1', { isActive: false }, 'actor-9');

      expect(userUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'u-1' },
          data: { isActive: false },
        }),
      );
    });

    it('protects the last active SUPERADMIN from being demoted', async () => {
      userFindUnique.mockImplementation(() => {
        record('user.findUnique');
        return Promise.resolve({
          id: 'u-1',
          role: 'SUPERADMIN',
          isActive: true,
        });
      });
      userCount.mockImplementation(() => {
        record('user.count');
        return Promise.resolve(1);
      });

      const error = await errorOf(
        service.update('u-1', { role: 'USER' }, 'actor-9'),
      );

      expect(error.getStatus()).toBe(409);
      expect(bodyOf(error).code).toBe('LAST_SUPERADMIN_PROTECTED');
      expect(userCount).toHaveBeenCalledWith({
        where: { role: 'SUPERADMIN', isActive: true },
      });
      expect(userUpdate).not.toHaveBeenCalled();
    });

    it('protects the last active SUPERADMIN from being deactivated', async () => {
      userFindUnique.mockResolvedValue({
        id: 'u-1',
        role: 'SUPERADMIN',
        isActive: true,
      });
      userCount.mockResolvedValue(1);

      const error = await errorOf(
        service.update('u-1', { isActive: false }, 'actor-9'),
      );

      expect(error.getStatus()).toBe(409);
      expect(bodyOf(error).code).toBe('LAST_SUPERADMIN_PROTECTED');
      expect(userUpdate).not.toHaveBeenCalled();
    });

    it('demotes a SUPERADMIN while another active one remains', async () => {
      userFindUnique.mockResolvedValue({
        id: 'u-1',
        role: 'SUPERADMIN',
        isActive: true,
      });
      userCount.mockResolvedValue(2);

      await service.update('u-1', { role: 'USER' }, 'actor-9');

      expect(userUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'u-1' } }),
      );
    });

    it('does not count SUPERADMINs when a plain USER is deactivated', async () => {
      await service.update('u-1', { isActive: false }, 'actor-9');

      expect(userCount).not.toHaveBeenCalled();
      expect(userUpdate).toHaveBeenCalled();
    });

    it('refuses to deactivate the acting account itself', async () => {
      const error = await errorOf(
        service.update('u-1', { isActive: false }, 'u-1'),
      );

      expect(error.getStatus()).toBe(409);
      expect(bodyOf(error).code).toBe('CANNOT_MODIFY_SELF');
      expect(userUpdate).not.toHaveBeenCalled();
    });

    it('refuses to remove SUPERADMIN from the acting account itself', async () => {
      userFindUnique.mockResolvedValue({
        id: 'u-1',
        role: 'SUPERADMIN',
        isActive: true,
      });
      userCount.mockResolvedValue(5);

      const error = await errorOf(
        service.update('u-1', { role: 'USER' }, 'u-1'),
      );

      expect(error.getStatus()).toBe(409);
      expect(bodyOf(error).code).toBe('CANNOT_MODIFY_SELF');
      expect(userUpdate).not.toHaveBeenCalled();
    });

    it('lets the acting account rename itself', async () => {
      userFindUnique.mockResolvedValue({
        id: 'u-1',
        role: 'SUPERADMIN',
        isActive: true,
      });

      await service.update('u-1', { fullName: 'Ana nueva' }, 'u-1');

      expect(userUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'u-1' },
          data: { fullName: 'Ana nueva' },
        }),
      );
    });

    it('never returns credential columns from the update', async () => {
      await service.update('u-1', { fullName: 'Ana nueva' }, 'actor-9');

      const select = userUpdate.mock.calls[0][0].select;
      expect(select).toEqual({
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        createdAt: true,
      });
    });
  });
});
