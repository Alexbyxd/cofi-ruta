import { BadRequestException } from '@nestjs/common';
import { PrismaClient, type MerchantRole, type Role } from '@prisma/client';
import { Pool } from 'pg';
import { CoffeeShopsService } from '../../src/coffee-shops/coffee-shops.service';
import { DomainException } from '../../src/common/errors/domain.exception';
import { ZodValidationPipe } from '../../src/common/pipes/zod-validation.pipe';
import { PrismaService } from '../../src/prisma/prisma.service';
import {
  createCoffeeShopSchema,
  updateCoffeeShopSchema,
} from '../../src/coffee-shops/dto/coffee-shops.dto';
import { createTestPrisma, truncateAll, uniqueSuffix } from './helpers';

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

interface ShopOverrides {
  name?: string;
  slug?: string;
  coverUrl?: string | null;
  description?: string | null;
  address?: string;
  neighborhood?: string | null;
  status?: 'DRAFT' | 'ACTIVE' | 'SUSPENDED';
}

describe('Administración de cafeterías (S1, S2, S4, S5)', () => {
  let prisma: PrismaClient;
  let pool: Pool;
  let service: CoffeeShopsService;

  beforeAll(() => {
    const test = createTestPrisma();
    prisma = test.prisma;
    pool = test.pool;
    service = new CoffeeShopsService(prisma as unknown as PrismaService);
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await pool.end();
  });

  beforeEach(async () => {
    await truncateAll(prisma);
  });

  function createUser(
    name: string,
    options: { role?: Role } = {},
  ): Promise<{ id: string; email: string }> {
    const suffix = uniqueSuffix();

    return prisma.user.create({
      data: {
        email: `${name.toLowerCase().replace(/\s+/g, '-')}-${suffix}@cofi.test`,
        fullName: `${name} de prueba`,
        role: options.role ?? 'USER',
      },
      select: { id: true, email: true },
    });
  }

  function createShopFixture(overrides: ShopOverrides = {}) {
    const suffix = uniqueSuffix();

    return prisma.coffeeShop.create({
      data: {
        name: overrides.name ?? `Café ${suffix}`,
        slug: overrides.slug ?? `cafe-${suffix}`,
        ...(overrides.coverUrl !== undefined
          ? { coverUrl: overrides.coverUrl }
          : {}),
        description: overrides.description ?? 'Descripción de prueba',
        address: overrides.address ?? 'Calle de prueba 123',
        neighborhood: overrides.neighborhood ?? 'Centro',
        latitude: '-17.960000',
        longitude: '-67.110000',
        phone: '+59170000000',
        status: overrides.status ?? 'ACTIVE',
      },
    });
  }

  function createMembership(
    coffeeShopId: string,
    userId: string,
    role: MerchantRole,
  ) {
    return prisma.merchantStaff.create({
      data: { coffeeShopId, userId, role },
    });
  }

  function createCategory(name = 'Cafés') {
    const suffix = uniqueSuffix();
    return prisma.category.create({
      data: {
        name: `${name} ${suffix}`,
        slug: `${name.toLowerCase()}-${suffix}`,
        sortOrder: 1,
      },
    });
  }

  describe('listado, detalle y scoping de OWNER (S4)', () => {
    it('lists everything for SUPERADMIN and only owned shops for OWNER', async () => {
      const owned = await createShopFixture({
        name: 'Propia',
        status: 'ACTIVE',
      });
      const managed = await createShopFixture({
        name: 'Solo gestionada',
        status: 'ACTIVE',
      });
      const foreign = await createShopFixture({
        name: 'Ajena',
        status: 'DRAFT',
      });

      const superadmin = await createUser('Super', { role: 'SUPERADMIN' });
      const owner = await createUser('Owner');
      const manager = await createUser('Manager');
      const staff = await createUser('Staff');

      await createMembership(owned.id, owner.id, 'OWNER');
      await createMembership(managed.id, owner.id, 'MANAGER');
      await createMembership(owned.id, manager.id, 'MANAGER');
      await createMembership(owned.id, staff.id, 'STAFF');

      const all = await service.list(
        { page: 1, limit: 20 },
        superadmin.id,
        'SUPERADMIN',
      );
      expect(all.total).toBe(3);
      expect(all.data.map((shop) => shop.id).sort()).toEqual(
        [owned.id, managed.id, foreign.id].sort(),
      );
      expect(Object.keys(all.data[0])).toEqual([
        'id',
        'name',
        'slug',
        'coverUrl',
        'address',
        'neighborhood',
        'status',
        'latitude',
        'longitude',
        'staffCount',
        'createdAt',
      ]);

      const own = await service.list({ page: 1, limit: 20 }, owner.id, 'USER');
      // La membresía MANAGER en `managed` no le da acceso como OWNER.
      expect(own.total).toBe(1);
      expect(own.data.map((shop) => shop.id)).toEqual([owned.id]);
      expect(own.data[0].staffCount).toBe(3);
      expect(own.data[0].latitude).toBe('-17.960000');
      expect(own.data[0].longitude).toBe('-67.110000');

      const managerList = await service.list(
        { page: 1, limit: 20 },
        manager.id,
        'USER',
      );
      expect(managerList).toEqual({
        data: [],
        total: 0,
        page: 1,
        limit: 20,
        counts: {
          total: 0,
          active: 0,
          draft: 0,
          suspended: 0,
          staff: 0,
          menuItems: 0,
        },
      });

      const staffList = await service.list(
        { page: 1, limit: 20 },
        staff.id,
        'USER',
      );
      expect(staffList).toEqual({
        data: [],
        total: 0,
        page: 1,
        limit: 20,
        counts: {
          total: 0,
          active: 0,
          draft: 0,
          suspended: 0,
          staff: 0,
          menuItems: 0,
        },
      });
    });

    it('filters by search and status and paginates the scoped listing', async () => {
      const owner = await createUser('Owner');
      const first = await createShopFixture({
        name: 'Alfa Café',
        neighborhood: 'Centro',
        status: 'ACTIVE',
      });
      const second = await createShopFixture({
        name: 'Beta Café',
        neighborhood: 'Sud',
        status: 'SUSPENDED',
      });
      const other = await createShopFixture({
        name: 'Alfa Ajena',
        status: 'ACTIVE',
      });
      await createMembership(first.id, owner.id, 'OWNER');
      await createMembership(second.id, owner.id, 'OWNER');

      const bySearch = await service.list(
        { page: 1, limit: 20, search: 'alfa' },
        owner.id,
        'USER',
      );
      expect(bySearch.total).toBe(1);
      expect(bySearch.data[0].id).toBe(first.id);

      const byStatus = await service.list(
        { page: 1, limit: 20, status: 'SUSPENDED' },
        owner.id,
        'USER',
      );
      expect(byStatus.total).toBe(1);
      expect(byStatus.data[0].id).toBe(second.id);

      const page2 = await service.list({ page: 2, limit: 1 }, owner.id, 'USER');
      expect(page2.total).toBe(2);
      expect(page2.data).toHaveLength(1);
      expect(page2.data[0].id).not.toBe(other.id);
    });

    it('returns the full detail to SUPERADMIN and the OWNER of the shop', async () => {
      const shop = await createShopFixture();
      await prisma.coffeeShop.update({
        where: { id: shop.id },
        data: { whatsapp: '+59171111111', instagram: '@cafe' },
      });
      const category = await createCategory('Cafés');
      await prisma.openingHours.create({
        data: {
          coffeeShopId: shop.id,
          dayOfWeek: 1,
          openTime: new Date(Date.UTC(1970, 0, 1, 8, 30)),
          closeTime: new Date(Date.UTC(1970, 0, 1, 18, 0)),
        },
      });
      await prisma.menuItem.create({
        data: {
          coffeeShopId: shop.id,
          categoryId: category.id,
          name: 'Latte',
          price: '18.50',
        },
      });

      const superadmin = await createUser('Super', { role: 'SUPERADMIN' });
      const owner = await createUser('Owner');
      await createMembership(shop.id, owner.id, 'OWNER');

      for (const [actorId, actorRole] of [
        [superadmin.id, 'SUPERADMIN'],
        [owner.id, 'USER'],
      ] as const) {
        const detail = await service.getById(shop.id, actorId, actorRole);

        expect(detail).toEqual(
          expect.objectContaining({
            id: shop.id,
            name: shop.name,
            slug: shop.slug,
            description: shop.description,
            address: shop.address,
            neighborhood: shop.neighborhood,
            status: 'ACTIVE',
            latitude: '-17.960000',
            longitude: '-67.110000',
            phone: shop.phone,
            whatsapp: '+59171111111',
            instagram: '@cafe',
            staffCount: 1,
            openingHours: [{ dayOfWeek: 1, open: '08:30', close: '18:00' }],
            menu: [
              {
                id: expect.any(String),
                name: 'Latte',
                description: null,
                price: '18.50',
                categoryId: category.id,
                categoryName: category.name,
                isAvailable: true,
                isFeatured: false,
                sortOrder: 0,
                archivedAt: null,
              },
            ],
          }),
        );
      }
    });

    it('answers COFFEE_SHOP_FORBIDDEN for a foreign shop and COFFEE_SHOP_NOT_FOUND only to SUPERADMIN', async () => {
      const own = await createShopFixture();
      const foreign = await createShopFixture();
      const superadmin = await createUser('Super', { role: 'SUPERADMIN' });
      const owner = await createUser('Owner');
      const foreignOwner = await createUser('ForeignOwner');
      await createMembership(own.id, owner.id, 'OWNER');
      await createMembership(foreign.id, foreignOwner.id, 'OWNER');

      for (const foreignId of [foreign.id, `fantasma-${uniqueSuffix()}`]) {
        const error = await errorOf(
          service.getById(foreignId, owner.id, 'USER'),
        );
        expect(error.getStatus()).toBe(403);
        expect(bodyOf(error).code).toBe('COFFEE_SHOP_FORBIDDEN');
      }

      const notFound = await errorOf(
        service.getById(
          `fantasma-${uniqueSuffix()}`,
          superadmin.id,
          'SUPERADMIN',
        ),
      );
      expect(notFound.getStatus()).toBe(404);
      expect(bodyOf(notFound).code).toBe('COFFEE_SHOP_NOT_FOUND');
    });
  });

  describe('counts por estado (S4)', () => {
    function createMenuItem(
      coffeeShopId: string,
      categoryId: string,
      name: string,
      archivedAt?: Date,
    ) {
      return prisma.menuItem.create({
        data: {
          coffeeShopId,
          categoryId,
          name: `${name} ${uniqueSuffix()}`,
          price: '12.00',
          ...(archivedAt ? { archivedAt } : {}),
        },
      });
    }

    it('counts the whole visible set for SUPERADMIN and ignores the query filters', async () => {
      const activeOne = await createShopFixture({
        name: 'Alfa Uno',
        status: 'ACTIVE',
      });
      const activeTwo = await createShopFixture({
        name: 'Alfa Dos',
        status: 'ACTIVE',
      });
      const draft = await createShopFixture({
        name: 'Beta Borrador',
        status: 'DRAFT',
      });
      const suspended = await createShopFixture({
        name: 'Gamma Suspendida',
        status: 'SUSPENDED',
      });
      const superadmin = await createUser('Super', { role: 'SUPERADMIN' });
      const ownerA = await createUser('Owner A');
      const ownerB = await createUser('Owner B');
      const manager = await createUser('Manager');

      await createMembership(activeOne.id, ownerA.id, 'OWNER');
      await createMembership(activeOne.id, manager.id, 'MANAGER');
      await createMembership(activeTwo.id, ownerA.id, 'OWNER');
      await createMembership(draft.id, ownerB.id, 'OWNER');
      await createMembership(suspended.id, ownerB.id, 'OWNER');

      const category = await createCategory('Cafés');
      await createMenuItem(activeOne.id, category.id, 'Activo Uno');
      await createMenuItem(
        activeOne.id,
        category.id,
        'Archivado Uno',
        new Date('2026-01-01T00:00:00.000Z'),
      );
      await createMenuItem(activeTwo.id, category.id, 'Activo Dos');
      await createMenuItem(activeTwo.id, category.id, 'Activo Tres');
      await createMenuItem(draft.id, category.id, 'Borrador Uno');
      await createMenuItem(suspended.id, category.id, 'Suspendido Uno');
      await createMenuItem(suspended.id, category.id, 'Suspendido Dos');

      const expectedCounts = {
        total: 4,
        active: 2,
        draft: 1,
        suspended: 1,
        staff: 5,
        menuItems: 6,
      };

      const unfiltered = await service.list(
        { page: 1, limit: 20 },
        superadmin.id,
        'SUPERADMIN',
      );
      expect(unfiltered.total).toBe(4);
      expect(unfiltered.counts).toEqual(expectedCounts);
      expect(Object.keys(unfiltered).sort()).toEqual([
        'counts',
        'data',
        'limit',
        'page',
        'total',
      ]);

      const byStatus = await service.list(
        { page: 1, limit: 20, status: 'SUSPENDED' },
        superadmin.id,
        'SUPERADMIN',
      );
      expect(byStatus.total).toBe(1);
      expect(byStatus.data.map((shop) => shop.id)).toEqual([suspended.id]);
      expect(byStatus.counts).toEqual(expectedCounts);

      const bySearch = await service.list(
        { page: 1, limit: 20, search: 'alfa' },
        superadmin.id,
        'SUPERADMIN',
      );
      expect(bySearch.total).toBe(2);
      expect(bySearch.data.map((shop) => shop.id)).toContain(activeOne.id);
      expect(bySearch.counts).toEqual(expectedCounts);

      const paginated = await service.list(
        { page: 2, limit: 1 },
        superadmin.id,
        'SUPERADMIN',
      );
      expect(paginated.total).toBe(4);
      expect(paginated.data).toHaveLength(1);
      expect(paginated.counts).toEqual(expectedCounts);
    });

    it('counts only the OWNER shops and ignores their filters too', async () => {
      const ownedActive = await createShopFixture({
        name: 'Propia Activa',
        status: 'ACTIVE',
      });
      const ownedDraft = await createShopFixture({
        name: 'Propia Borrador',
        status: 'DRAFT',
      });
      const managed = await createShopFixture({
        name: 'Solo gestionada',
        status: 'ACTIVE',
      });
      const foreign = await createShopFixture({
        name: 'Ajena',
        status: 'SUSPENDED',
      });

      const superadmin = await createUser('Super', { role: 'SUPERADMIN' });
      const owner = await createUser('Owner');
      const otherOwner = await createUser('OtherOwner');
      const staffOwned = await createUser('StaffOwned');
      const foreignOwner = await createUser('ForeignOwner');
      await createMembership(ownedActive.id, owner.id, 'OWNER');
      await createMembership(ownedActive.id, staffOwned.id, 'STAFF');
      await createMembership(ownedDraft.id, owner.id, 'OWNER');
      await createMembership(managed.id, owner.id, 'MANAGER');
      await createMembership(managed.id, otherOwner.id, 'OWNER');
      await createMembership(foreign.id, foreignOwner.id, 'OWNER');

      const category = await createCategory('Cafés');
      await createMenuItem(ownedActive.id, category.id, 'Propia Uno');
      await createMenuItem(ownedActive.id, category.id, 'Propia Dos');
      await createMenuItem(
        ownedActive.id,
        category.id,
        'Propia Archivada',
        new Date('2026-01-01T00:00:00.000Z'),
      );
      await createMenuItem(ownedDraft.id, category.id, 'Propia Borrador');
      await createMenuItem(managed.id, category.id, 'Gestionada Uno');
      await createMenuItem(managed.id, category.id, 'Gestionada Dos');
      await createMenuItem(managed.id, category.id, 'Gestionada Tres');
      await createMenuItem(foreign.id, category.id, 'Ajena Uno');
      await createMenuItem(foreign.id, category.id, 'Ajena Dos');

      const expectedOwnCounts = {
        total: 2,
        active: 1,
        draft: 1,
        suspended: 0,
        staff: 3,
        menuItems: 3,
      };

      const own = await service.list({ page: 1, limit: 20 }, owner.id, 'USER');
      expect(own.total).toBe(2);
      expect(own.counts).toEqual(expectedOwnCounts);

      const ownFiltered = await service.list(
        { page: 1, limit: 20, status: 'ACTIVE' },
        owner.id,
        'USER',
      );
      expect(ownFiltered.total).toBe(1);
      expect(ownFiltered.data.map((shop) => shop.id)).toEqual([ownedActive.id]);
      expect(ownFiltered.counts).toEqual(expectedOwnCounts);

      const all = await service.list(
        { page: 1, limit: 20 },
        superadmin.id,
        'SUPERADMIN',
      );
      expect(all.total).toBe(4);
      expect(all.counts).toEqual({
        total: 4,
        active: 2,
        draft: 1,
        suspended: 1,
        staff: 6,
        menuItems: 8,
      });
    });
  });

  describe('matriz de roles (S4)', () => {
    it('allows only SUPERADMIN and the shop OWNER on every scoped operation', async () => {
      const shop = await createShopFixture();
      const otherShop = await createShopFixture();
      const category = await createCategory('Cafés');
      const seedItem = await prisma.menuItem.create({
        data: {
          coffeeShopId: shop.id,
          categoryId: category.id,
          name: `Seed ${uniqueSuffix()}`,
          price: '10.00',
        },
      });

      const superadmin = await createUser('Super', { role: 'SUPERADMIN' });
      const ownerSelf = await createUser('OwnerSelf');
      const ownerOther = await createUser('OwnerOther');
      const managerSelf = await createUser('ManagerSelf');
      const staffSelf = await createUser('StaffSelf');
      const plainUser = await createUser('PlainUser');

      await createMembership(shop.id, ownerSelf.id, 'OWNER');
      await createMembership(otherShop.id, ownerOther.id, 'OWNER');
      await createMembership(shop.id, managerSelf.id, 'MANAGER');
      await createMembership(shop.id, staffSelf.id, 'STAFF');

      const actors = [
        {
          label: 'SUPERADMIN',
          id: superadmin.id,
          role: 'SUPERADMIN',
          allowed: true,
        },
        {
          label: 'OWNER propio',
          id: ownerSelf.id,
          role: 'USER',
          allowed: true,
        },
        {
          label: 'OWNER ajeno',
          id: ownerOther.id,
          role: 'USER',
          allowed: false,
        },
        { label: 'MANAGER', id: managerSelf.id, role: 'USER', allowed: false },
        { label: 'STAFF', id: staffSelf.id, role: 'USER', allowed: false },
        { label: 'USER', id: plainUser.id, role: 'USER', allowed: false },
      ];

      for (const actor of actors) {
        const detailResult = await service
          .getById(shop.id, actor.id, actor.role)
          .then(() => ({ ok: true as const }))
          .catch((error: unknown) => ({ ok: false as const, error }));

        if (actor.allowed) {
          expect({ label: actor.label, ok: detailResult.ok }).toEqual({
            label: actor.label,
            ok: true,
          });
          continue;
        }

        expect({ label: actor.label, ok: detailResult.ok }).toEqual({
          label: actor.label,
          ok: false,
        });
        const detailError = (detailResult as { error: DomainException }).error;
        expect(detailError).toBeInstanceOf(DomainException);
        expect(detailError.getStatus()).toBe(403);
        expect(bodyOf(detailError).code).toBe('COFFEE_SHOP_FORBIDDEN');

        const attempts = [
          service.update(
            shop.id,
            { description: 'tomado' },
            actor.id,
            actor.role,
          ),
          service.replaceOpeningHours(
            shop.id,
            { hours: [{ dayOfWeek: 1, open: '08:00', close: '09:00' }] },
            actor.id,
            actor.role,
          ),
          service.createMenuItem(
            shop.id,
            {
              categoryId: category.id,
              name: `Intruso ${uniqueSuffix()}`,
              price: 10,
            },
            actor.id,
            actor.role,
          ),
          service.updateMenuItem(
            shop.id,
            seedItem.id,
            { name: 'Cambio intruso' },
            actor.id,
            actor.role,
          ),
          service.archiveMenuItem(shop.id, seedItem.id, actor.id, actor.role),
        ];

        for (const attempt of attempts) {
          const error = await errorOf(attempt);
          expect(error.getStatus()).toBe(403);
          expect(bodyOf(error).code).toBe('COFFEE_SHOP_FORBIDDEN');
        }
      }

      const persisted = await prisma.coffeeShop.findUniqueOrThrow({
        where: { id: shop.id },
      });
      expect(persisted.description).toBe(shop.description);
      await expect(
        prisma.openingHours.count({ where: { coffeeShopId: shop.id } }),
      ).resolves.toBe(0);
      await expect(
        prisma.menuItem.count({ where: { coffeeShopId: shop.id } }),
      ).resolves.toBe(1);
      const item = await prisma.menuItem.findUniqueOrThrow({
        where: { id: seedItem.id },
      });
      expect(item.name).toBe(seedItem.name);
      expect(item.archivedAt).toBeNull();

      // OWNER propio ejerce escritura real sobre su cafetería.
      const updated = await service.update(
        shop.id,
        { description: 'Edición del dueño' },
        ownerSelf.id,
        'USER',
      );
      expect(updated.description).toBe('Edición del dueño');

      const withHours = await service.replaceOpeningHours(
        shop.id,
        { hours: [{ dayOfWeek: 1, open: '09:00', close: '17:00' }] },
        ownerSelf.id,
        'USER',
      );
      expect(withHours.openingHours).toEqual([
        { dayOfWeek: 1, open: '09:00', close: '17:00' },
      ]);

      const menuItem = await service.createMenuItem(
        shop.id,
        { categoryId: category.id, name: 'Mocaccino', price: 19 },
        ownerSelf.id,
        'USER',
      );
      expect(menuItem.name).toBe('Mocaccino');
    });
  });

  describe('alta y edición (S2, S5)', () => {
    it('creates a coffee shop with required coordinates and default status', async () => {
      const created = await service.create({
        name: 'Nueva Cafetería',
        slug: 'nueva-cafeteria',
        address: 'Calle Principal 10',
        latitude: -17.961234,
        longitude: -67.115678,
      });

      expect(created).toEqual(
        expect.objectContaining({
          id: expect.any(String),
          name: 'Nueva Cafetería',
          slug: 'nueva-cafeteria',
          address: 'Calle Principal 10',
          neighborhood: null,
          coverUrl: null,
          status: 'DRAFT',
          latitude: '-17.961234',
          longitude: '-67.115678',
          description: null,
          phone: null,
          whatsapp: null,
          instagram: null,
          staffCount: 0,
          openingHours: [],
          menu: [],
          createdAt: expect.any(Date),
        }),
      );

      const active = await service.create({
        name: 'Activa',
        slug: 'activa',
        address: 'Calle 2',
        latitude: -17.96,
        longitude: -67.11,
        status: 'ACTIVE',
        description: 'Abierta',
      });
      expect(active.status).toBe('ACTIVE');
    });

    it('saves coverUrl on create, returns it in list and detail, updates and clears it (S10)', async () => {
      const superadmin = await createUser('Super', { role: 'SUPERADMIN' });
      const coverUrl = 'https://cdn.cofi.test/portada.jpg';

      const created = await service.create({
        name: 'Con Portada',
        slug: `con-portada-${uniqueSuffix()}`,
        address: 'Calle 1',
        latitude: -17.96,
        longitude: -67.11,
        coverUrl,
      });

      expect(created.coverUrl).toBe(coverUrl);
      await expect(
        prisma.coffeeShop
          .findUniqueOrThrow({ where: { id: created.id } })
          .then((row) => row.coverUrl),
      ).resolves.toBe(coverUrl);

      const detail = await service.getById(
        created.id,
        superadmin.id,
        'SUPERADMIN',
      );
      expect(detail.coverUrl).toBe(coverUrl);

      const listed = await service.list(
        { page: 1, limit: 20 },
        superadmin.id,
        'SUPERADMIN',
      );
      expect(listed.data).toHaveLength(1);
      expect(listed.data[0].coverUrl).toBe(coverUrl);

      const newCover = 'https://cdn.cofi.test/otra-portada.jpg';
      const updated = await service.update(
        created.id,
        { coverUrl: newCover },
        superadmin.id,
        'SUPERADMIN',
      );
      expect(updated.coverUrl).toBe(newCover);
      await expect(
        prisma.coffeeShop
          .findUniqueOrThrow({ where: { id: created.id } })
          .then((row) => row.coverUrl),
      ).resolves.toBe(newCover);

      const cleared = await service.update(
        created.id,
        { coverUrl: null },
        superadmin.id,
        'SUPERADMIN',
      );
      expect(cleared.coverUrl).toBeNull();
      await expect(
        prisma.coffeeShop
          .findUniqueOrThrow({ where: { id: created.id } })
          .then((row) => row.coverUrl),
      ).resolves.toBeNull();

      const listedAfterClear = await service.list(
        { page: 1, limit: 20 },
        superadmin.id,
        'SUPERADMIN',
      );
      expect(listedAfterClear.data[0].coverUrl).toBeNull();
    });

    it('rejects a coverUrl over 500 characters with a 400 field error and saves nothing (S10)', async () => {
      const tooLong = 'a'.repeat(501);

      const createErrors = errorsOf(() =>
        new ZodValidationPipe(createCoffeeShopSchema).transform({
          name: 'Portada Larga',
          slug: 'portada-larga',
          address: 'Calle 1',
          latitude: -17.96,
          longitude: -67.11,
          coverUrl: tooLong,
        }),
      );
      expect(createErrors.map((issue) => issue.field)).toContain('coverUrl');
      await expect(prisma.coffeeShop.count()).resolves.toBe(0);

      const created = await createShopFixture({ slug: 'portada-ok' });
      const updateErrors = errorsOf(() =>
        new ZodValidationPipe(updateCoffeeShopSchema).transform({
          coverUrl: tooLong,
        }),
      );
      expect(updateErrors.map((issue) => issue.field)).toContain('coverUrl');

      const persisted = await prisma.coffeeShop.findUniqueOrThrow({
        where: { id: created.id },
      });
      expect(persisted.coverUrl).toBeNull();
    });

    it('maps a duplicate slug to 409 COFFEE_SHOP_SLUG_TAKEN on create and update', async () => {
      const existing = await createShopFixture({ slug: 'repetido' });
      const other = await createShopFixture({ slug: 'otro-slug' });

      const createError = await errorOf(
        service.create({
          name: 'Otra',
          slug: 'repetido',
          address: 'Calle 1',
          latitude: -17.96,
          longitude: -67.11,
        }),
      );
      expect(createError.getStatus()).toBe(409);
      expect(bodyOf(createError).code).toBe('COFFEE_SHOP_SLUG_TAKEN');

      const superadmin = await createUser('Super', { role: 'SUPERADMIN' });
      const updateError = await errorOf(
        service.update(
          other.id,
          { slug: 'repetido' },
          superadmin.id,
          'SUPERADMIN',
        ),
      );
      expect(updateError.getStatus()).toBe(409);
      expect(bodyOf(updateError).code).toBe('COFFEE_SHOP_SLUG_TAKEN');

      const persisted = await prisma.coffeeShop.findUniqueOrThrow({
        where: { id: other.id },
      });
      expect(persisted.slug).toBe('otro-slug');
      expect(existing.slug).toBe('repetido');
      await expect(prisma.coffeeShop.count()).resolves.toBe(2);
    });

    it('lets an OWNER edit base fields and SUPERADMIN change status', async () => {
      const shop = await createShopFixture();
      const owner = await createUser('Owner');
      const superadmin = await createUser('Super', { role: 'SUPERADMIN' });
      await createMembership(shop.id, owner.id, 'OWNER');

      const updated = await service.update(
        shop.id,
        {
          name: 'Nombre nuevo',
          description: 'Descripción nueva',
          address: 'Dirección nueva',
          neighborhood: 'Sud',
          latitude: -17.95,
          longitude: -67.12,
          phone: '+59172222222',
          whatsapp: '+59173333333',
          instagram: '@nuevo',
        },
        owner.id,
        'USER',
      );

      expect(updated).toEqual(
        expect.objectContaining({
          name: 'Nombre nuevo',
          description: 'Descripción nueva',
          address: 'Dirección nueva',
          neighborhood: 'Sud',
          latitude: '-17.950000',
          longitude: '-67.120000',
          phone: '+59172222222',
          whatsapp: '+59173333333',
          instagram: '@nuevo',
          status: 'ACTIVE',
        }),
      );

      const suspended = await service.update(
        shop.id,
        { status: 'SUSPENDED' },
        superadmin.id,
        'SUPERADMIN',
      );
      expect(suspended.status).toBe('SUSPENDED');
    });

    it('refuses a status change sent by an OWNER with STATUS_REQUIRES_SUPERADMIN', async () => {
      const shop = await createShopFixture({ status: 'ACTIVE' });
      const owner = await createUser('Owner');
      await createMembership(shop.id, owner.id, 'OWNER');

      for (const status of ['SUSPENDED', 'DRAFT', 'ACTIVE'] as const) {
        const error = await errorOf(
          service.update(
            shop.id,
            { name: 'No debe guardarse', status },
            owner.id,
            'USER',
          ),
        );

        expect(error.getStatus()).toBe(403);
        expect(bodyOf(error).code).toBe('STATUS_REQUIRES_SUPERADMIN');
      }

      const persisted = await prisma.coffeeShop.findUniqueOrThrow({
        where: { id: shop.id },
      });
      expect(persisted.status).toBe('ACTIVE');
      expect(persisted.name).toBe(shop.name);
    });

    it('answers 404 COFFEE_SHOP_NOT_FOUND to SUPERADMIN and 403 to OWNER on unknown ids', async () => {
      const superadmin = await createUser('Super', { role: 'SUPERADMIN' });
      const owner = await createUser('Owner');
      await createMembership((await createShopFixture()).id, owner.id, 'OWNER');
      const unknownId = `fantasma-${uniqueSuffix()}`;

      const superError = await errorOf(
        service.update(
          unknownId,
          { name: 'Nadie' },
          superadmin.id,
          'SUPERADMIN',
        ),
      );
      expect(superError.getStatus()).toBe(404);
      expect(bodyOf(superError).code).toBe('COFFEE_SHOP_NOT_FOUND');

      const ownerError = await errorOf(
        service.update(unknownId, { name: 'Nadie' }, owner.id, 'USER'),
      );
      expect(ownerError.getStatus()).toBe(403);
      expect(bodyOf(ownerError).code).toBe('COFFEE_SHOP_FORBIDDEN');
    });
  });

  describe('horarios (S2)', () => {
    it('replaces the complete set and exchanges HH:MM strings', async () => {
      const shop = await createShopFixture();
      const owner = await createUser('Owner');
      await createMembership(shop.id, owner.id, 'OWNER');

      const first = await service.replaceOpeningHours(
        shop.id,
        {
          hours: [
            { dayOfWeek: 1, open: '08:30', close: '18:00' },
            { dayOfWeek: 2, open: '09:00', close: '13:30' },
          ],
        },
        owner.id,
        'USER',
      );
      expect(first.openingHours).toEqual([
        { dayOfWeek: 1, open: '08:30', close: '18:00' },
        { dayOfWeek: 2, open: '09:00', close: '13:30' },
      ]);

      const replaced = await service.replaceOpeningHours(
        shop.id,
        {
          hours: [{ dayOfWeek: 7, open: '10:00', close: '20:00' }],
        },
        owner.id,
        'USER',
      );
      expect(replaced.openingHours).toEqual([
        { dayOfWeek: 7, open: '10:00', close: '20:00' },
      ]);
      await expect(
        prisma.openingHours.count({ where: { coffeeShopId: shop.id } }),
      ).resolves.toBe(1);

      const cleared = await service.replaceOpeningHours(
        shop.id,
        { hours: [] },
        owner.id,
        'USER',
      );
      expect(cleared.openingHours).toEqual([]);
      await expect(
        prisma.openingHours.count({ where: { coffeeShopId: shop.id } }),
      ).resolves.toBe(0);
    });

    it('rolls back the replacement when the new set violates the uniqueness constraint', async () => {
      const shop = await createShopFixture();
      const owner = await createUser('Owner');
      await createMembership(shop.id, owner.id, 'OWNER');

      await service.replaceOpeningHours(
        shop.id,
        { hours: [{ dayOfWeek: 1, open: '08:00', close: '18:00' }] },
        owner.id,
        'USER',
      );

      await expect(
        service.replaceOpeningHours(
          shop.id,
          {
            hours: [
              { dayOfWeek: 2, open: '09:00', close: '17:00' },
              { dayOfWeek: 2, open: '09:00', close: '17:00' },
            ],
          },
          owner.id,
          'USER',
        ),
      ).rejects.toBeDefined();

      const rows = await prisma.openingHours.findMany({
        where: { coffeeShopId: shop.id },
      });
      expect(rows).toHaveLength(1);
      expect(rows[0].dayOfWeek).toBe(1);
    });
  });

  describe('categorías y menú (S2)', () => {
    it('exposes the global categories as CategoryRow', async () => {
      const first = await prisma.category.create({
        data: { name: 'Bebidas', slug: 'bebidas', sortOrder: 2 },
      });
      const second = await prisma.category.create({
        data: { name: 'Comidas', slug: 'comidas', sortOrder: 1 },
      });

      const result = await service.listCategories();

      expect(result).toEqual({
        data: [
          { id: second.id, name: 'Comidas', slug: 'comidas' },
          { id: first.id, name: 'Bebidas', slug: 'bebidas' },
        ],
      });
    });

    it('creates, updates and archives menu items logically', async () => {
      const shop = await createShopFixture();
      const otherShop = await createShopFixture();
      const owner = await createUser('Owner');
      await createMembership(shop.id, owner.id, 'OWNER');
      const drinks = await createCategory('Bebidas');
      const sweets = await createCategory('Postres');

      const created = await service.createMenuItem(
        shop.id,
        {
          categoryId: drinks.id,
          name: 'Cappuccino',
          description: 'Espresso con leche',
          price: 16.5,
          isAvailable: false,
          isFeatured: true,
          sortOrder: 3,
        },
        owner.id,
        'USER',
      );

      expect(created).toEqual({
        id: expect.any(String),
        name: 'Cappuccino',
        description: 'Espresso con leche',
        price: '16.50',
        categoryId: drinks.id,
        categoryName: drinks.name,
        isAvailable: false,
        isFeatured: true,
        sortOrder: 3,
        archivedAt: null,
      });

      const updated = await service.updateMenuItem(
        shop.id,
        created.id,
        {
          name: 'Cappuccino grande',
          categoryId: sweets.id,
          price: 19.9,
          isAvailable: true,
        },
        owner.id,
        'USER',
      );
      expect(updated).toEqual(
        expect.objectContaining({
          id: created.id,
          name: 'Cappuccino grande',
          categoryId: sweets.id,
          categoryName: sweets.name,
          price: '19.90',
          isAvailable: true,
          isFeatured: true,
          sortOrder: 3,
        }),
      );

      const archived = await service.archiveMenuItem(
        shop.id,
        created.id,
        owner.id,
        'USER',
      );
      expect(archived.id).toBe(created.id);
      expect(archived.archivedAt).toBeInstanceOf(Date);

      const row = await prisma.menuItem.findUniqueOrThrow({
        where: { id: created.id },
      });
      expect(row.archivedAt).not.toBeNull();

      const detail = await service.getById(shop.id, owner.id, 'USER');
      expect(detail.menu).toEqual([]);

      // La misma categoría y nombre puede existir en otra cafetería.
      const inOther = await service.createMenuItem(
        otherShop.id,
        {
          categoryId: drinks.id,
          name: 'Cappuccino',
          price: 15,
        },
        (await createUser('Super', { role: 'SUPERADMIN' })).id,
        'SUPERADMIN',
      );
      expect(inOther.name).toBe('Cappuccino');
    });

    it('maps the unique menu item name to 409 MENU_ITEM_NAME_TAKEN', async () => {
      const shop = await createShopFixture();
      const owner = await createUser('Owner');
      await createMembership(shop.id, owner.id, 'OWNER');
      const category = await createCategory('Bebidas');

      const first = await service.createMenuItem(
        shop.id,
        { categoryId: category.id, name: 'Latte', price: 18 },
        owner.id,
        'USER',
      );
      const second = await service.createMenuItem(
        shop.id,
        { categoryId: category.id, name: 'Mocaccino', price: 19 },
        owner.id,
        'USER',
      );

      const createError = await errorOf(
        service.createMenuItem(
          shop.id,
          { categoryId: category.id, name: 'Latte', price: 20 },
          owner.id,
          'USER',
        ),
      );
      expect(createError.getStatus()).toBe(409);
      expect(bodyOf(createError).code).toBe('MENU_ITEM_NAME_TAKEN');

      const updateError = await errorOf(
        service.updateMenuItem(
          shop.id,
          second.id,
          { name: first.name },
          owner.id,
          'USER',
        ),
      );
      expect(updateError.getStatus()).toBe(409);
      expect(bodyOf(updateError).code).toBe('MENU_ITEM_NAME_TAKEN');

      await expect(
        prisma.menuItem.count({ where: { coffeeShopId: shop.id } }),
      ).resolves.toBe(2);
    });

    it('answers MENU_ITEM_NOT_FOUND for an unknown item or an item of another shop', async () => {
      const shop = await createShopFixture();
      const otherShop = await createShopFixture();
      const owner = await createUser('Owner');
      await createMembership(shop.id, owner.id, 'OWNER');
      const category = await createCategory('Bebidas');
      const otherItem = await prisma.menuItem.create({
        data: {
          coffeeShopId: otherShop.id,
          categoryId: category.id,
          name: `Ajeno ${uniqueSuffix()}`,
          price: '11.00',
        },
      });

      const unknownUpdate = await errorOf(
        service.updateMenuItem(
          shop.id,
          `fantasma-${uniqueSuffix()}`,
          { name: 'Nadie' },
          owner.id,
          'USER',
        ),
      );
      expect(unknownUpdate.getStatus()).toBe(404);
      expect(bodyOf(unknownUpdate).code).toBe('MENU_ITEM_NOT_FOUND');

      const foreignUpdate = await errorOf(
        service.updateMenuItem(
          shop.id,
          otherItem.id,
          { name: 'Cambio' },
          owner.id,
          'USER',
        ),
      );
      expect(foreignUpdate.getStatus()).toBe(404);
      expect(bodyOf(foreignUpdate).code).toBe('MENU_ITEM_NOT_FOUND');

      const foreignArchive = await errorOf(
        service.archiveMenuItem(shop.id, otherItem.id, owner.id, 'USER'),
      );
      expect(foreignArchive.getStatus()).toBe(404);
      expect(bodyOf(foreignArchive).code).toBe('MENU_ITEM_NOT_FOUND');

      const persisted = await prisma.menuItem.findUniqueOrThrow({
        where: { id: otherItem.id },
      });
      expect(persisted.name).toBe(otherItem.name);
      expect(persisted.archivedAt).toBeNull();
    });

    it('answers 404 COFFEE_SHOP_NOT_FOUND on menu writes to an unknown shop for SUPERADMIN', async () => {
      const superadmin = await createUser('Super', { role: 'SUPERADMIN' });
      const category = await createCategory('Bebidas');
      const unknownId = `fantasma-${uniqueSuffix()}`;

      const createError = await errorOf(
        service.createMenuItem(
          unknownId,
          { categoryId: category.id, name: 'Latte', price: 18 },
          superadmin.id,
          'SUPERADMIN',
        ),
      );
      expect(createError.getStatus()).toBe(404);
      expect(bodyOf(createError).code).toBe('COFFEE_SHOP_NOT_FOUND');
      await expect(prisma.menuItem.count()).resolves.toBe(0);
    });
  });
});
