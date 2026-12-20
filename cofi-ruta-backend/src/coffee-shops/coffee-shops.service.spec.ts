import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { CoffeeShopsService } from './coffee-shops.service';
import {
  createCoffeeShopSchema,
  createMenuItemSchema,
  listCoffeeShopsQuerySchema,
  openingHoursSchema,
  updateCoffeeShopSchema,
  updateMenuItemSchema,
} from './dto/coffee-shops.dto';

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

function uniqueConstraintError(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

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

describe('CoffeeShops DTO validation edge', () => {
  it('normalises the create body and accepts numeric coordinates as strings', () => {
    const dto = new ZodValidationPipe(createCoffeeShopSchema).transform({
      name: '  Café Nuevo  ',
      slug: '  cafe-nuevo  ',
      address: '  Calle 123  ',
      latitude: '-17.960000',
      longitude: '-67.110000',
      status: 'ACTIVE',
    });

    expect(dto).toEqual({
      name: 'Café Nuevo',
      slug: 'cafe-nuevo',
      address: 'Calle 123',
      latitude: -17.96,
      longitude: -67.11,
      status: 'ACTIVE',
    });
  });

  it('rejects a create body without coordinates or with out-of-range ones', () => {
    const missing = errorsOf(() =>
      new ZodValidationPipe(createCoffeeShopSchema).transform({
        name: 'Café',
        slug: 'cafe',
        address: 'Calle 1',
      }),
    );
    expect(missing.map((issue) => issue.field)).toContain('latitude');
    expect(missing.map((issue) => issue.field)).toContain('longitude');

    const outOfRange = errorsOf(() =>
      new ZodValidationPipe(createCoffeeShopSchema).transform({
        name: 'Café',
        slug: 'cafe',
        address: 'Calle 1',
        latitude: '91',
        longitude: '-181',
      }),
    );
    expect(outOfRange.map((issue) => issue.field)).toEqual(
      expect.arrayContaining(['latitude', 'longitude']),
    );

    const notNumber = errorsOf(() =>
      new ZodValidationPipe(createCoffeeShopSchema).transform({
        name: 'Café',
        slug: 'cafe',
        address: 'Calle 1',
        latitude: 'abc',
        longitude: '',
      }),
    );
    expect(notNumber.map((issue) => issue.field)).toEqual(
      expect.arrayContaining(['latitude', 'longitude']),
    );
  });

  it('rejects an invalid status or unknown field on create and update', () => {
    const invalidStatus = errorsOf(() =>
      new ZodValidationPipe(createCoffeeShopSchema).transform({
        name: 'Café',
        slug: 'cafe',
        address: 'Calle 1',
        latitude: -17.96,
        longitude: -67.11,
        status: 'DELETED',
      }),
    );
    expect(invalidStatus.map((issue) => issue.field)).toContain('status');

    const unknownField = errorsOf(() =>
      new ZodValidationPipe(updateCoffeeShopSchema).transform({
        name: 'Café',
        rating: 5,
      }),
    );
    expect(unknownField.length).toBeGreaterThan(0);
  });

  it('accepts coverUrl as optional text up to 500 chars on create and update', () => {
    const created = new ZodValidationPipe(createCoffeeShopSchema).transform({
      name: 'Café',
      slug: 'cafe',
      address: 'Calle 1',
      latitude: -17.96,
      longitude: -67.11,
      coverUrl: '  https://cdn.cofi.test/portada.jpg  ',
    });
    expect(created).toEqual({
      name: 'Café',
      slug: 'cafe',
      address: 'Calle 1',
      latitude: -17.96,
      longitude: -67.11,
      coverUrl: 'https://cdn.cofi.test/portada.jpg',
    });

    expect(
      new ZodValidationPipe(updateCoffeeShopSchema).transform({
        coverUrl: '  https://cdn.cofi.test/otra.jpg  ',
      }),
    ).toEqual({ coverUrl: 'https://cdn.cofi.test/otra.jpg' });

    expect(
      new ZodValidationPipe(updateCoffeeShopSchema).transform({
        coverUrl: null,
      }),
    ).toEqual({ coverUrl: null });

    expect(
      new ZodValidationPipe(createCoffeeShopSchema).transform({
        name: 'Café',
        slug: 'cafe',
        address: 'Calle 1',
        latitude: -17.96,
        longitude: -67.11,
        coverUrl: 'a'.repeat(500),
      }).coverUrl,
    ).toHaveLength(500);

    const tooLong = 'a'.repeat(501);
    const createErrors = errorsOf(() =>
      new ZodValidationPipe(createCoffeeShopSchema).transform({
        name: 'Café',
        slug: 'cafe',
        address: 'Calle 1',
        latitude: -17.96,
        longitude: -67.11,
        coverUrl: tooLong,
      }),
    );
    expect(createErrors.map((issue) => issue.field)).toContain('coverUrl');

    const updateErrors = errorsOf(() =>
      new ZodValidationPipe(updateCoffeeShopSchema).transform({
        coverUrl: tooLong,
      }),
    );
    expect(updateErrors.map((issue) => issue.field)).toContain('coverUrl');

    const unknownField = errorsOf(() =>
      new ZodValidationPipe(updateCoffeeShopSchema).transform({
        coverUrl: 'https://cdn.cofi.test/portada.jpg',
        rating: 5,
      }),
    );
    expect(unknownField.length).toBeGreaterThan(0);
    expect(unknownField.map((issue) => issue.field)).not.toContain('coverUrl');
  });

  it('defaults and coerces the listing query while keeping it strict', () => {
    expect(
      new ZodValidationPipe(listCoffeeShopsQuerySchema).transform({}),
    ).toEqual({ page: 1, limit: 20 });

    expect(
      new ZodValidationPipe(listCoffeeShopsQuerySchema).transform({
        page: '3',
        limit: '50',
        search: '  centro  ',
        status: 'SUSPENDED',
      }),
    ).toEqual({
      page: 3,
      limit: 50,
      search: 'centro',
      status: 'SUSPENDED',
    });

    const aboveMax = errorsOf(() =>
      new ZodValidationPipe(listCoffeeShopsQuerySchema).transform({
        limit: '101',
      }),
    );
    expect(aboveMax.map((issue) => issue.field)).toContain('limit');

    const forbiddenParam = errorsOf(() =>
      new ZodValidationPipe(listCoffeeShopsQuerySchema).transform({
        coffeeShopId: 'shop-ajena',
      }),
    );
    expect(forbiddenParam.length).toBeGreaterThan(0);
  });

  it('rejects hours outside 1..7 and times that are not HH:MM', () => {
    const valid = new ZodValidationPipe(openingHoursSchema).transform({
      hours: [{ dayOfWeek: 7, open: '00:00', close: '23:59' }],
    });
    expect(valid).toEqual({
      hours: [{ dayOfWeek: 7, open: '00:00', close: '23:59' }],
    });

    const invalidDay = errorsOf(() =>
      new ZodValidationPipe(openingHoursSchema).transform({
        hours: [
          { dayOfWeek: 0, open: '08:00', close: '18:00' },
          { dayOfWeek: 8, open: '08:00', close: '18:00' },
        ],
      }),
    );
    expect(invalidDay.map((issue) => issue.field)).toEqual(
      expect.arrayContaining(['hours.0.dayOfWeek', 'hours.1.dayOfWeek']),
    );

    const invalidTime = errorsOf(() =>
      new ZodValidationPipe(openingHoursSchema).transform({
        hours: [
          { dayOfWeek: 1, open: '9:00', close: '18:00' },
          { dayOfWeek: 2, open: '08:00', close: '24:00' },
          { dayOfWeek: 3, open: '08:00', close: '18:60' },
        ],
      }),
    );
    expect(invalidTime.map((issue) => issue.field)).toEqual(
      expect.arrayContaining([
        'hours.0.open',
        'hours.1.close',
        'hours.2.close',
      ]),
    );
  });

  it('validates the menu create and update bodies', () => {
    const created = new ZodValidationPipe(createMenuItemSchema).transform({
      categoryId: ' cat-1 ',
      name: '  Cappuccino  ',
      price: '16.5',
      isAvailable: false,
      isFeatured: true,
      sortOrder: 2,
    });
    expect(created).toEqual({
      categoryId: 'cat-1',
      name: 'Cappuccino',
      price: 16.5,
      isAvailable: false,
      isFeatured: true,
      sortOrder: 2,
    });

    const invalidCreate = errorsOf(() =>
      new ZodValidationPipe(createMenuItemSchema).transform({
        name: '',
        price: -1,
      }),
    );
    expect(invalidCreate.map((issue) => issue.field)).toEqual(
      expect.arrayContaining(['categoryId', 'name', 'price']),
    );

    expect(
      new ZodValidationPipe(updateMenuItemSchema).transform({
        isFeatured: false,
      }),
    ).toEqual({ isFeatured: false });

    const invalidUpdate = errorsOf(() =>
      new ZodValidationPipe(updateMenuItemSchema).transform({
        price: 'abc',
      }),
    );
    expect(invalidUpdate.map((issue) => issue.field)).toContain('price');
  });
});

describe('CoffeeShopsService (reglas de dominio)', () => {
  let prisma: {
    coffeeShop: {
      findMany: jest.Mock;
      count: jest.Mock;
      groupBy: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    merchantStaff: { findUnique: jest.Mock; count: jest.Mock };
    menuItem: {
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
      count: jest.Mock;
    };
    category: { findMany: jest.Mock };
    openingHours: { deleteMany: jest.Mock; createMany: jest.Mock };
    $transaction: jest.Mock;
  };
  let service: CoffeeShopsService;

  beforeEach(() => {
    prisma = {
      coffeeShop: {
        findMany: jest.fn(),
        count: jest.fn(),
        groupBy: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      merchantStaff: {
        findUnique: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      menuItem: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      category: { findMany: jest.fn() },
      openingHours: {
        deleteMany: jest.fn(),
        createMany: jest.fn(),
      },
      $transaction: jest.fn(),
    };

    prisma.$transaction.mockImplementation((callback: unknown) => {
      if (typeof callback === 'function') {
        return (callback as (tx: unknown) => unknown)(prisma);
      }
      return Promise.all(callback as Promise<unknown>[]);
    });

    service = new CoffeeShopsService(prisma as unknown as PrismaService);
  });

  it('scopes the OWNER listing by OWNER memberships and leaves SUPERADMIN unscoped', async () => {
    prisma.coffeeShop.findMany.mockResolvedValue([]);
    prisma.coffeeShop.count.mockResolvedValue(0);

    await service.list({ page: 1, limit: 20 }, 'u-owner', 'USER');
    expect(prisma.coffeeShop.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          merchantStaff: {
            some: { userId: 'u-owner', role: 'OWNER' },
          },
        },
      }),
    );

    prisma.coffeeShop.findMany.mockClear();
    await service.list({ page: 1, limit: 20 }, 'u-super', 'SUPERADMIN');
    const args = prisma.coffeeShop.findMany.mock.calls[0][0] as {
      where: Record<string, unknown>;
    };
    expect(args.where).not.toHaveProperty('merchantStaff');
  });

  it('returns status counts over the whole visible set ignoring the filters', async () => {
    prisma.coffeeShop.findMany.mockResolvedValue([]);
    prisma.coffeeShop.count.mockResolvedValue(1);
    prisma.coffeeShop.groupBy.mockResolvedValue([
      { status: 'ACTIVE', _count: { _all: 2 } },
      { status: 'DRAFT', _count: { _all: 1 } },
      { status: 'SUSPENDED', _count: { _all: 3 } },
    ]);
    prisma.merchantStaff.count.mockResolvedValue(4);
    prisma.menuItem.count.mockResolvedValue(5);

    const result = await service.list(
      { page: 1, limit: 20, status: 'SUSPENDED', search: 'centro' },
      'u-super',
      'SUPERADMIN',
    );

    expect(prisma.coffeeShop.groupBy).toHaveBeenCalledTimes(1);
    expect(prisma.coffeeShop.groupBy).toHaveBeenCalledWith({
      by: ['status'],
      where: {},
      orderBy: { status: 'asc' },
      _count: { _all: true },
    });
    expect(prisma.merchantStaff.count).toHaveBeenCalledWith({
      where: { coffeeShop: {} },
    });
    expect(prisma.menuItem.count).toHaveBeenCalledWith({
      where: { coffeeShop: {}, archivedAt: null },
    });
    expect(result).toEqual({
      data: [],
      total: 1,
      page: 1,
      limit: 20,
      counts: {
        total: 6,
        active: 2,
        draft: 1,
        suspended: 3,
        staff: 4,
        menuItems: 5,
      },
    });
    expect(Object.keys(result).sort()).toEqual([
      'counts',
      'data',
      'limit',
      'page',
      'total',
    ]);
  });

  it('scopes the status counts to the shops the OWNER owns', async () => {
    prisma.coffeeShop.findMany.mockResolvedValue([]);
    prisma.coffeeShop.count.mockResolvedValue(0);
    prisma.coffeeShop.groupBy.mockResolvedValue([
      { status: 'ACTIVE', _count: { _all: 1 } },
    ]);
    prisma.merchantStaff.count.mockResolvedValue(2);
    prisma.menuItem.count.mockResolvedValue(3);

    const result = await service.list(
      { page: 1, limit: 20, status: 'DRAFT' },
      'u-owner',
      'USER',
    );

    expect(prisma.coffeeShop.groupBy).toHaveBeenCalledWith({
      by: ['status'],
      where: {
        merchantStaff: { some: { userId: 'u-owner', role: 'OWNER' } },
      },
      orderBy: { status: 'asc' },
      _count: { _all: true },
    });
    expect(prisma.merchantStaff.count).toHaveBeenCalledWith({
      where: {
        coffeeShop: {
          merchantStaff: { some: { userId: 'u-owner', role: 'OWNER' } },
        },
      },
    });
    expect(prisma.menuItem.count).toHaveBeenCalledWith({
      where: {
        coffeeShop: {
          merchantStaff: { some: { userId: 'u-owner', role: 'OWNER' } },
        },
        archivedAt: null,
      },
    });
    expect(result.total).toBe(0);
    expect(result.counts).toEqual({
      total: 1,
      active: 1,
      draft: 0,
      suspended: 0,
      staff: 2,
      menuItems: 3,
    });
  });

  it('forbids a foreign coffee shop before reading it', async () => {
    prisma.merchantStaff.findUnique.mockResolvedValue(null);

    const error = await errorOf(service.getById('shop-a', 'u-owner', 'USER'));
    expect(prisma.merchantStaff.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId_coffeeShopId: { userId: 'u-owner', coffeeShopId: 'shop-a' },
        },
      }),
    );
    expect(error.getStatus()).toBe(403);
    expect(bodyOf(error).code).toBe('COFFEE_SHOP_FORBIDDEN');
    expect(prisma.coffeeShop.findUnique).not.toHaveBeenCalled();
  });

  it('does not grant access through a MANAGER or STAFF membership', async () => {
    for (const role of ['MANAGER', 'STAFF']) {
      prisma.merchantStaff.findUnique.mockResolvedValue({ role });

      const error = await errorOf(service.getById('shop-a', 'u-actor', 'USER'));
      expect(error.getStatus()).toBe(403);
      expect(bodyOf(error).code).toBe('COFFEE_SHOP_FORBIDDEN');
    }
  });

  it('answers STATUS_REQUIRES_SUPERADMIN when an OWNER sends status', async () => {
    prisma.merchantStaff.findUnique.mockResolvedValue({ role: 'OWNER' });
    prisma.coffeeShop.findUnique.mockResolvedValue({ id: 'shop-a' });

    const error = await errorOf(
      service.update(
        'shop-a',
        { name: 'Nuevo', status: 'SUSPENDED' },
        'u-owner',
        'USER',
      ),
    );

    expect(error.getStatus()).toBe(403);
    expect(bodyOf(error).code).toBe('STATUS_REQUIRES_SUPERADMIN');
    expect(prisma.coffeeShop.update).not.toHaveBeenCalled();
  });

  it('maps a duplicate slug to COFFEE_SHOP_SLUG_TAKEN', async () => {
    prisma.coffeeShop.create.mockRejectedValue(uniqueConstraintError());

    const error = await errorOf(
      service.create({
        name: 'Café',
        slug: 'repetido',
        address: 'Calle 1',
        latitude: -17.96,
        longitude: -67.11,
      }),
    );

    expect(error.getStatus()).toBe(409);
    expect(bodyOf(error).code).toBe('COFFEE_SHOP_SLUG_TAKEN');
  });

  it('persists coverUrl on create and update and maps it into the response', async () => {
    const detailRecord = (coverUrl: string | null) => ({
      id: 'shop-a',
      name: 'Café',
      slug: 'cafe',
      coverUrl,
      description: null,
      address: 'Calle 1',
      neighborhood: null,
      latitude: new Prisma.Decimal('-17.960000'),
      longitude: new Prisma.Decimal('-67.110000'),
      phone: null,
      whatsapp: null,
      instagram: null,
      status: 'DRAFT',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      _count: { merchantStaff: 0 },
      openingHours: [],
      menuItems: [],
    });

    prisma.coffeeShop.create.mockResolvedValue(
      detailRecord('https://cdn.cofi.test/portada.jpg'),
    );
    const created = await service.create({
      name: 'Café',
      slug: 'cafe',
      address: 'Calle 1',
      latitude: -17.96,
      longitude: -67.11,
      coverUrl: 'https://cdn.cofi.test/portada.jpg',
    });

    expect(prisma.coffeeShop.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          coverUrl: 'https://cdn.cofi.test/portada.jpg',
        }),
        select: expect.objectContaining({ coverUrl: true }),
      }),
    );
    expect(created.coverUrl).toBe('https://cdn.cofi.test/portada.jpg');

    prisma.merchantStaff.findUnique.mockResolvedValue({ role: 'OWNER' });
    prisma.coffeeShop.findUnique.mockResolvedValue({ id: 'shop-a' });
    prisma.coffeeShop.update.mockResolvedValue(
      detailRecord('https://cdn.cofi.test/otra.jpg'),
    );

    const updated = await service.update(
      'shop-a',
      { coverUrl: 'https://cdn.cofi.test/otra.jpg' },
      'u-owner',
      'USER',
    );

    expect(prisma.coffeeShop.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { coverUrl: 'https://cdn.cofi.test/otra.jpg' },
      }),
    );
    expect(updated.coverUrl).toBe('https://cdn.cofi.test/otra.jpg');

    prisma.coffeeShop.update.mockResolvedValue(detailRecord(null));

    const cleared = await service.update(
      'shop-a',
      { coverUrl: null },
      'u-owner',
      'USER',
    );

    expect(prisma.coffeeShop.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: { coverUrl: null } }),
    );
    expect(cleared.coverUrl).toBeNull();
  });

  it('replaces the whole opening-hours set inside a transaction', async () => {
    prisma.merchantStaff.findUnique.mockResolvedValue({ role: 'OWNER' });
    prisma.coffeeShop.findUnique
      .mockResolvedValueOnce({ id: 'shop-a' })
      .mockResolvedValueOnce({
        id: 'shop-a',
        name: 'Café',
        slug: 'cafe',
        coverUrl: null,
        description: null,
        address: 'Calle 1',
        neighborhood: null,
        latitude: new Prisma.Decimal('-17.960000'),
        longitude: new Prisma.Decimal('-67.110000'),
        phone: null,
        whatsapp: null,
        instagram: null,
        status: 'ACTIVE',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        _count: { merchantStaff: 0 },
        openingHours: [
          {
            dayOfWeek: 1,
            openTime: new Date(Date.UTC(1970, 0, 1, 8, 30)),
            closeTime: new Date(Date.UTC(1970, 0, 1, 18, 0)),
          },
        ],
        menuItems: [],
      });

    const detail = await service.replaceOpeningHours(
      'shop-a',
      { hours: [{ dayOfWeek: 1, open: '08:30', close: '18:00' }] },
      'u-owner',
      'USER',
    );

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.openingHours.deleteMany).toHaveBeenCalledWith({
      where: { coffeeShopId: 'shop-a' },
    });
    expect(prisma.openingHours.createMany).toHaveBeenCalledWith({
      data: [
        {
          coffeeShopId: 'shop-a',
          dayOfWeek: 1,
          openTime: new Date(Date.UTC(1970, 0, 1, 8, 30)),
          closeTime: new Date(Date.UTC(1970, 0, 1, 18, 0)),
        },
      ],
    });
    expect(detail.openingHours).toEqual([
      { dayOfWeek: 1, open: '08:30', close: '18:00' },
    ]);
  });

  it('maps a duplicate menu item name to MENU_ITEM_NAME_TAKEN', async () => {
    prisma.merchantStaff.findUnique.mockResolvedValue({ role: 'OWNER' });
    prisma.coffeeShop.findUnique.mockResolvedValue({ id: 'shop-a' });
    prisma.menuItem.create.mockRejectedValue(uniqueConstraintError());

    const error = await errorOf(
      service.createMenuItem(
        'shop-a',
        { categoryId: 'cat-1', name: 'Latte', price: 18 },
        'u-owner',
        'USER',
      ),
    );

    expect(error.getStatus()).toBe(409);
    expect(bodyOf(error).code).toBe('MENU_ITEM_NAME_TAKEN');
  });

  it('archives a menu item with archivedAt instead of deleting the row', async () => {
    prisma.merchantStaff.findUnique.mockResolvedValue({ role: 'OWNER' });
    prisma.coffeeShop.findUnique.mockResolvedValue({ id: 'shop-a' });
    prisma.menuItem.findFirst.mockResolvedValue({ id: 'item-1' });
    prisma.menuItem.update.mockResolvedValue({
      id: 'item-1',
      name: 'Latte',
      description: null,
      price: new Prisma.Decimal('18.00'),
      categoryId: 'cat-1',
      isAvailable: true,
      isFeatured: false,
      sortOrder: 0,
      archivedAt: new Date('2026-01-02T00:00:00.000Z'),
      category: { name: 'Cafés' },
    });

    const archived = await service.archiveMenuItem(
      'shop-a',
      'item-1',
      'u-owner',
      'USER',
    );

    expect(prisma.menuItem.delete).not.toHaveBeenCalled();
    expect(prisma.menuItem.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'item-1' },
        data: { archivedAt: expect.any(Date) },
      }),
    );
    expect(archived).toEqual({
      id: 'item-1',
      name: 'Latte',
      description: null,
      price: '18.00',
      categoryId: 'cat-1',
      categoryName: 'Cafés',
      isAvailable: true,
      isFeatured: false,
      sortOrder: 0,
      archivedAt: new Date('2026-01-02T00:00:00.000Z'),
    });
  });
});
