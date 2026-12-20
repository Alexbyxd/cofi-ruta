import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ACCESS_ROLES_KEY } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { CoffeeShopsController } from './coffee-shops.controller';
import { CoffeeShopsService } from './coffee-shops.service';
import {
  createMenuItemSchema,
  openingHoursSchema,
} from './dto/coffee-shops.dto';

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

type RouteName =
  | 'list'
  | 'getOne'
  | 'create'
  | 'update'
  | 'replaceOpeningHours'
  | 'listCategories'
  | 'createMenuItem'
  | 'updateMenuItem'
  | 'archiveMenuItem';

const ROUTES: RouteName[] = [
  'list',
  'getOne',
  'create',
  'update',
  'replaceOpeningHours',
  'listCategories',
  'createMenuItem',
  'updateMenuItem',
  'archiveMenuItem',
];

const ROUTE_ROLES: Record<RouteName, string[]> = {
  list: ['SUPERADMIN', 'OWNER'],
  getOne: ['SUPERADMIN', 'OWNER'],
  create: ['SUPERADMIN'],
  update: ['SUPERADMIN', 'OWNER'],
  replaceOpeningHours: ['SUPERADMIN', 'OWNER'],
  listCategories: ['SUPERADMIN', 'OWNER'],
  createMenuItem: ['SUPERADMIN', 'OWNER'],
  updateMenuItem: ['SUPERADMIN', 'OWNER'],
  archiveMenuItem: ['SUPERADMIN', 'OWNER'],
};

const ROUTE_PARAMS: Record<RouteName, Record<string, string>> = {
  list: {},
  getOne: { id: 'shop-a' },
  create: {},
  update: { id: 'shop-a' },
  replaceOpeningHours: { id: 'shop-a' },
  listCategories: {},
  createMenuItem: { id: 'shop-a' },
  updateMenuItem: { id: 'shop-a', itemId: 'item-a' },
  archiveMenuItem: { id: 'shop-a', itemId: 'item-a' },
};

function handlerOf(route: RouteName): (...args: unknown[]) => unknown {
  const descriptor = Object.getOwnPropertyDescriptor(
    CoffeeShopsController.prototype,
    route,
  );

  return descriptor?.value as (...args: unknown[]) => unknown;
}

function contextFor(route: RouteName, request: FakeRequest): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: <T>() => request as T }),
    getHandler: () => handlerOf(route),
    getClass: () => CoffeeShopsController,
  } as unknown as ExecutionContext;
}

interface Actor {
  label: string;
  user?: { id: string; role: string };
  membershipFor?: 'shop-a' | 'shop-b' | null;
  membershipRole?: string;
  allowed: boolean;
}

/**
 * Matriz de roles de S4/S5 a nivel de guard: `SUPERADMIN` pasa todas, `OWNER`
 * pasa las rutas compartidas, y `MANAGER`, `STAFF` y `USER` quedan fuera de
 * todo el módulo. La pertenencia del `OWNER` a una cafetería concreta la
 * resuelve el servicio y se prueba en el spec de DB.
 */
const ACTORS: Actor[] = [
  {
    label: 'SUPERADMIN',
    user: { id: 'u-super', role: 'SUPERADMIN' },
    membershipFor: null,
    allowed: true,
  },
  {
    label: 'OWNER',
    user: { id: 'u-owner', role: 'USER' },
    membershipFor: 'shop-a',
    membershipRole: 'OWNER',
    allowed: true,
  },
  {
    label: 'MANAGER',
    user: { id: 'u-manager', role: 'USER' },
    membershipFor: 'shop-a',
    membershipRole: 'MANAGER',
    allowed: false,
  },
  {
    label: 'STAFF',
    user: { id: 'u-staff', role: 'USER' },
    membershipFor: 'shop-a',
    membershipRole: 'STAFF',
    allowed: false,
  },
  {
    label: 'USER',
    user: { id: 'u-user', role: 'USER' },
    membershipFor: null,
    allowed: false,
  },
];

describe('CoffeeShopsController authorization wiring (S4, S5)', () => {
  let findFirst: jest.Mock;
  let guard: RolesGuard;

  beforeEach(() => {
    findFirst = jest.fn();
    guard = new RolesGuard(new Reflector(), {
      merchantStaff: { findFirst },
    } as unknown as PrismaService);
  });

  it('applies identity and role guards, in that order', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, CoffeeShopsController)).toEqual(
      [JwtAuthGuard, RolesGuard],
    );
  });

  it('mounts the routes under the admin path', () => {
    expect(Reflect.getMetadata('path', CoffeeShopsController)).toBe('admin');
  });

  it.each(ROUTES)('declares the allowed roles on %s', (route) => {
    expect(Reflect.getMetadata(ACCESS_ROLES_KEY, handlerOf(route))).toEqual(
      ROUTE_ROLES[route],
    );
  });

  function prepareMembership(actor: Actor) {
    findFirst.mockImplementation(
      (args: {
        where: {
          userId: string;
          role: { in: string[] };
        };
      }) => {
        const allowedRoles = args.where.role.in;

        if (
          !actor.membershipFor ||
          !allowedRoles.includes(actor.membershipRole ?? 'STAFF')
        ) {
          return Promise.resolve(null);
        }

        return Promise.resolve({ id: `m-${actor.membershipFor}` });
      },
    );
  }

  async function authorizationOf(
    route: RouteName,
    actor: Actor,
  ): Promise<unknown> {
    prepareMembership(actor);

    return guard
      .canActivate(
        contextFor(route, {
          user: actor.user,
          params: { ...ROUTE_PARAMS[route] },
        }),
      )
      .then(
        () => null,
        (reason: unknown) => reason,
      );
  }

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
        const expectedAllowed =
          actor.user?.role === 'SUPERADMIN'
            ? true
            : ROUTE_ROLES[route].includes('OWNER') && actor.allowed;
        const error = await authorizationOf(route, actor);

        if (expectedAllowed) {
          expect(error).toBeNull();
        } else {
          expect(error).toBeInstanceOf(ForbiddenException);
          expect((error as ForbiddenException).getStatus()).toBe(403);
        }
      },
    );
  }

  it('only allows SUPERADMIN to create a coffee shop', async () => {
    const owner = ACTORS[1];
    const error = await authorizationOf('create', owner);

    expect(error).toBeInstanceOf(ForbiddenException);
    expect(findFirst).not.toHaveBeenCalled();
  });
});

describe('CoffeeShopsController delegation', () => {
  let coffeeShopsService: {
    list: jest.Mock;
    getById: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
    replaceOpeningHours: jest.Mock;
    listCategories: jest.Mock;
    createMenuItem: jest.Mock;
    updateMenuItem: jest.Mock;
    archiveMenuItem: jest.Mock;
  };
  let controller: CoffeeShopsController;

  beforeEach(() => {
    coffeeShopsService = {
      list: jest.fn().mockResolvedValue({
        data: [{ id: 'shop-a' }],
        total: 1,
        page: 1,
        limit: 20,
      }),
      getById: jest.fn().mockResolvedValue({ id: 'shop-a' }),
      create: jest.fn().mockResolvedValue({ id: 'shop-new' }),
      update: jest.fn().mockResolvedValue({ id: 'shop-a' }),
      replaceOpeningHours: jest.fn().mockResolvedValue({ id: 'shop-a' }),
      listCategories: jest.fn().mockResolvedValue({
        data: [{ id: 'cat-1', name: 'Café', slug: 'cafe' }],
      }),
      createMenuItem: jest.fn().mockResolvedValue({ id: 'item-1' }),
      updateMenuItem: jest.fn().mockResolvedValue({ id: 'item-1' }),
      archiveMenuItem: jest.fn().mockResolvedValue({ id: 'item-1' }),
    };

    controller = new CoffeeShopsController(
      coffeeShopsService as unknown as CoffeeShopsService,
    );
  });

  it('passes the listing query and the acting user to the service', async () => {
    const query = {
      page: 2,
      limit: 10,
      search: 'cafe',
      status: 'ACTIVE' as const,
    };

    await expect(controller.list(query, 'u-owner', 'USER')).resolves.toEqual({
      data: [{ id: 'shop-a' }],
      total: 1,
      page: 1,
      limit: 20,
    });
    expect(coffeeShopsService.list).toHaveBeenCalledWith(
      query,
      'u-owner',
      'USER',
    );
  });

  it('passes the acting user to every OWNER-scoped route', async () => {
    await controller.getOne('shop-a', 'u-owner', 'USER');
    expect(coffeeShopsService.getById).toHaveBeenCalledWith(
      'shop-a',
      'u-owner',
      'USER',
    );

    await controller.update('shop-a', { name: 'Nuevo' }, 'u-owner', 'USER');
    expect(coffeeShopsService.update).toHaveBeenCalledWith(
      'shop-a',
      { name: 'Nuevo' },
      'u-owner',
      'USER',
    );

    const hours = {
      hours: [{ dayOfWeek: 1, open: '08:00', close: '18:00' }],
    };
    await controller.replaceOpeningHours('shop-a', hours, 'u-owner', 'USER');
    expect(coffeeShopsService.replaceOpeningHours).toHaveBeenCalledWith(
      'shop-a',
      hours,
      'u-owner',
      'USER',
    );

    await controller.createMenuItem(
      'shop-a',
      {
        categoryId: 'cat-1',
        name: 'Latte',
        price: 18,
      },
      'u-owner',
      'USER',
    );
    expect(coffeeShopsService.createMenuItem).toHaveBeenCalledWith(
      'shop-a',
      { categoryId: 'cat-1', name: 'Latte', price: 18 },
      'u-owner',
      'USER',
    );

    await controller.updateMenuItem(
      'shop-a',
      'item-1',
      { name: 'Latte grande' },
      'u-owner',
      'USER',
    );
    expect(coffeeShopsService.updateMenuItem).toHaveBeenCalledWith(
      'shop-a',
      'item-1',
      { name: 'Latte grande' },
      'u-owner',
      'USER',
    );

    await controller.archiveMenuItem('shop-a', 'item-1', 'u-owner', 'USER');
    expect(coffeeShopsService.archiveMenuItem).toHaveBeenCalledWith(
      'shop-a',
      'item-1',
      'u-owner',
      'USER',
    );
  });

  it('delegates creation without an actor and categories as data', async () => {
    const dto = {
      name: 'Café Nuevo',
      slug: 'cafe-nuevo',
      address: 'Calle 123',
      latitude: -17.96,
      longitude: -67.11,
    };

    await controller.create(dto);
    expect(coffeeShopsService.create).toHaveBeenCalledWith(dto);

    await expect(controller.listCategories()).resolves.toEqual({
      data: [{ id: 'cat-1', name: 'Café', slug: 'cafe' }],
    });
  });

  it('parses menu and hours payloads through the validation pipe', () => {
    const menu = new ZodValidationPipe(createMenuItemSchema).transform({
      categoryId: ' cat-1 ',
      name: '  Latte  ',
      price: '18.5',
    });

    expect(menu).toEqual({
      categoryId: 'cat-1',
      name: 'Latte',
      price: 18.5,
    });

    const hours = new ZodValidationPipe(openingHoursSchema).transform({
      hours: [{ dayOfWeek: 1, open: '08:30', close: '18:00' }],
    });

    expect(hours).toEqual({
      hours: [{ dayOfWeek: 1, open: '08:30', close: '18:00' }],
    });
  });
});
