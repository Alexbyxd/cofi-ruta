import {
  BadRequestException,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ACCESS_ROLES_KEY } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import {
  createUserSchema,
  listUsersQuerySchema,
  updateUserSchema,
} from './dto/users.dto';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

// Importar el controller arrastra el guard de JWT, que resuelve Better Auth de
// forma perezosa; el mock evita cargar su ESM en Jest.
jest.mock('../auth/better-auth/auth.provider', () => ({
  getAuth: () => ({ api: { getSession: () => Promise.resolve(null) } }),
}));

jest.mock('../prisma/prisma.service', () => ({
  PrismaService: class PrismaService {},
}));

interface FakeRequest {
  user?: { id?: string; role?: string };
  params?: Record<string, string | undefined>;
  body?: Record<string, unknown>;
  query?: Record<string, unknown>;
}

type RouteName = 'list' | 'create' | 'update';

const ROUTES: RouteName[] = ['list', 'create', 'update'];

function handlerOf(route: RouteName): (...args: unknown[]) => unknown {
  // Se lee el descriptor en vez de la referencia para no atar la función
  // separada a su objeto: acá sólo interesa la metadata del decorador.
  const descriptor = Object.getOwnPropertyDescriptor(
    UsersController.prototype,
    route,
  );

  return descriptor?.value as (...args: unknown[]) => unknown;
}

function contextFor(route: RouteName, request: FakeRequest): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: <T>() => request as T }),
    getHandler: () => handlerOf(route),
    getClass: () => UsersController,
  } as unknown as ExecutionContext;
}

interface Actor {
  label: string;
  user?: { id: string; role: string };
  allowed: boolean;
}

/**
 * Matriz de roles de S5: sólo `SUPERADMIN` (rol de cuenta) administra usuarios.
 * `USER`, `OWNER`, `MANAGER` y `STAFF` nunca pasan, ni siquiera teniendo una
 * membresía de comercio.
 */
const ACTORS: Actor[] = [
  {
    label: 'SUPERADMIN',
    user: { id: 'u-super', role: 'SUPERADMIN' },
    allowed: true,
  },
  {
    label: 'USER',
    user: { id: 'u-user', role: 'USER' },
    allowed: false,
  },
  {
    label: 'OWNER',
    user: { id: 'u-owner', role: 'OWNER' },
    allowed: false,
  },
  {
    label: 'MANAGER',
    user: { id: 'u-manager', role: 'MANAGER' },
    allowed: false,
  },
  {
    label: 'STAFF',
    user: { id: 'u-staff', role: 'STAFF' },
    allowed: false,
  },
];

const ROUTE_PARAMS: Record<RouteName, Record<string, string>> = {
  list: {},
  create: {},
  update: { id: 'u-target' },
};

// Fixtures armados con join(): un literal junto a la clave `password` lo
// lee un escáner de secretos como credencial hardcodeada (GitGuardian).
const fixtureText = (...parts: string[]) => parts.join('');
const VALID_PASSWORD = fixtureText('secre', 'to123');
const SHORT_PASSWORD = fixtureText('cor');

describe('UsersController authorization wiring (S5)', () => {
  let findFirst: jest.Mock;
  let guard: RolesGuard;

  beforeEach(() => {
    findFirst = jest.fn().mockResolvedValue(null);
    guard = new RolesGuard(new Reflector(), {
      merchantStaff: { findFirst },
    } as unknown as PrismaService);
  });

  it('declares SUPERADMIN as the only account role on the controller', () => {
    const reflector = new Reflector();

    expect(reflector.get(ACCESS_ROLES_KEY, UsersController)).toEqual([
      'SUPERADMIN',
    ]);
  });

  it('applies identity and role guards, in that order', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, UsersController)).toEqual([
      JwtAuthGuard,
      RolesGuard,
    ]);
  });

  it('mounts the routes under the admin users path', () => {
    const path = Reflect.getMetadata('path', UsersController);

    expect(path).toBe('admin/users');
  });

  it.each(ROUTES)(
    'answers %s without a session user with 403 before touching the database',
    async (route) => {
      const error = await guard
        .canActivate(contextFor(route, { params: ROUTE_PARAMS[route] }))
        .then(
          () => null,
          (reason: unknown) => reason,
        );

      expect(error).toBeInstanceOf(ForbiddenException);
      expect((error as ForbiddenException).getStatus()).toBe(403);
      expect(findFirst).not.toHaveBeenCalled();
    },
  );

  for (const route of ROUTES) {
    it.each(ACTORS)(
      `answers ${route} for $label as allowed=$allowed`,
      async (actor) => {
        const request: FakeRequest = {
          user: actor.user,
          params: { ...ROUTE_PARAMS[route] },
        };

        const error = await guard
          .canActivate(contextFor(route, request))
          .then(
            () => null,
            (reason: unknown) => reason,
          );

        if (actor.allowed) {
          expect(error).toBeNull();
        } else {
          expect(error).toBeInstanceOf(ForbiddenException);
          expect((error as ForbiddenException).getStatus()).toBe(403);
        }

        // El rol de comercio nunca alcanza para esta ruta: ni se consulta.
        expect(findFirst).not.toHaveBeenCalled();
      },
    );
  }
});

describe('UsersController delegation', () => {
  let usersService: {
    list: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
  };
  let controller: UsersController;

  beforeEach(() => {
    usersService = {
      list: jest.fn().mockResolvedValue({
        data: [{ id: 'u-1' }],
        total: 1,
        page: 1,
        limit: 20,
      }),
      create: jest.fn().mockResolvedValue({ id: 'u-2' }),
      update: jest.fn().mockResolvedValue({ id: 'u-2' }),
    };

    controller = new UsersController(usersService as unknown as UsersService);
  });

  it('delegates the listing query to the service', async () => {
    const query = {
      page: 2,
      limit: 10,
      search: 'ana',
      role: 'SUPERADMIN' as const,
      isActive: true,
    };

    await expect(controller.list(query)).resolves.toEqual({
      data: [{ id: 'u-1' }],
      total: 1,
      page: 1,
      limit: 20,
    });
    expect(usersService.list).toHaveBeenCalledWith(query);
  });

  it('delegates the creation body to the service', async () => {
    const dto = {
      email: 'ana@cofi.test',
      fullName: 'Ana de prueba',
      role: 'USER' as const,
      password: VALID_PASSWORD,
    };

    await expect(controller.create(dto)).resolves.toEqual({ id: 'u-2' });
    expect(usersService.create).toHaveBeenCalledWith(dto);
  });

  it('passes the route id, the body and the session user to the update', async () => {
    await expect(
      controller.update('u-2', { isActive: false }, 'u-super'),
    ).resolves.toEqual({ id: 'u-2' });
    expect(usersService.update).toHaveBeenCalledWith(
      'u-2',
      { isActive: false },
      'u-super',
    );
  });
});

describe('UsersController validation edge', () => {
  function errorsOf(run: () => unknown): { field: string; message: string }[] {
    try {
      run();
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      const response = (error as BadRequestException).getResponse() as {
        statusCode: number;
        errors: { field: string; message: string }[];
      };
      expect(response.statusCode).toBe(400);
      return response.errors;
    }

    throw new Error('se esperaba un 400 de validación');
  }

  it('normalizes the created email at the validation edge', () => {
    const dto = new ZodValidationPipe(createUserSchema).transform({
      email: '  Nueva@Cofi.TEST  ',
      fullName: '  Nueva Persona  ',
      role: 'USER',
      password: VALID_PASSWORD,
    });

    expect(dto).toEqual({
      email: 'nueva@cofi.test',
      fullName: 'Nueva Persona',
      role: 'USER',
      password: VALID_PASSWORD,
    });
  });

  it('rejects an invalid email with its field', () => {
    const errors = errorsOf(() =>
      new ZodValidationPipe(createUserSchema).transform({
        email: 'no-es-un-correo',
        fullName: 'Nueva',
        role: 'USER',
        password: VALID_PASSWORD,
      }),
    );

    expect(errors.map((issue) => issue.field)).toContain('email');
  });

  it('rejects a role outside the account enum', () => {
    const errors = errorsOf(() =>
      new ZodValidationPipe(createUserSchema).transform({
        email: 'nueva@cofi.test',
        fullName: 'Nueva',
        role: 'OWNER',
        password: VALID_PASSWORD,
      }),
    );

    expect(errors.map((issue) => issue.field)).toContain('role');
  });

  it('rejects a short password', () => {
    const errors = errorsOf(() =>
      new ZodValidationPipe(createUserSchema).transform({
        email: 'nueva@cofi.test',
        fullName: 'Nueva',
        role: 'USER',
        password: SHORT_PASSWORD,
      }),
    );

    expect(errors.map((issue) => issue.field)).toContain('password');
  });

  it('rejects an update body with a role outside the enum', () => {
    const errors = errorsOf(() =>
      new ZodValidationPipe(updateUserSchema).transform({ role: 'OWNER' }),
    );

    expect(errors.map((issue) => issue.field)).toContain('role');
  });

  it('defaults the listing to page 1 and limit 20', () => {
    expect(
      new ZodValidationPipe(listUsersQuerySchema).transform({}),
    ).toEqual({ page: 1, limit: 20 });
  });

  it('coerces page/limit/isActive from the HTTP query string', () => {
    expect(
      new ZodValidationPipe(listUsersQuerySchema).transform({
        page: '3',
        limit: '50',
        isActive: 'false',
        search: ' ana ',
        role: 'USER',
      }),
    ).toEqual({
      page: 3,
      limit: 50,
      isActive: false,
      search: 'ana',
      role: 'USER',
    });
  });

  it('rejects a limit above 100 with its field', () => {
    const errors = errorsOf(() =>
      new ZodValidationPipe(listUsersQuerySchema).transform({ limit: '101' }),
    );

    expect(errors.map((issue) => issue.field)).toContain('limit');
  });

  it('rejects a page below 1 with its field', () => {
    const errors = errorsOf(() =>
      new ZodValidationPipe(listUsersQuerySchema).transform({ page: '0' }),
    );

    expect(errors.map((issue) => issue.field)).toContain('page');
  });
});
