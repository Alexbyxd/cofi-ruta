import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { coffeeShopsErrors } from './coffee-shops.errors';
import type {
  CreateCoffeeShopDto,
  CreateMenuItemDto,
  ListCoffeeShopsQueryDto,
  ReplaceOpeningHoursDto,
  UpdateCoffeeShopDto,
  UpdateMenuItemDto,
} from './dto/coffee-shops.dto';

const menuItemSelect = {
  id: true,
  name: true,
  description: true,
  price: true,
  categoryId: true,
  isAvailable: true,
  isFeatured: true,
  sortOrder: true,
  archivedAt: true,
  category: { select: { name: true } },
} satisfies Prisma.MenuItemSelect;

const shopRowSelect = {
  id: true,
  name: true,
  slug: true,
  coverUrl: true,
  address: true,
  neighborhood: true,
  status: true,
  latitude: true,
  longitude: true,
  createdAt: true,
  _count: { select: { merchantStaff: true } },
} satisfies Prisma.CoffeeShopSelect;

const openingHoursOrderBy: Prisma.OpeningHoursOrderByWithRelationInput[] = [
  { dayOfWeek: 'asc' },
  { openTime: 'asc' },
];

const menuOrderBy: Prisma.MenuItemOrderByWithRelationInput[] = [
  { category: { sortOrder: 'asc' } },
  { sortOrder: 'asc' },
  { name: 'asc' },
  { id: 'asc' },
];

const shopDetailSelect = {
  ...shopRowSelect,
  description: true,
  phone: true,
  whatsapp: true,
  instagram: true,
  openingHours: {
    select: { dayOfWeek: true, openTime: true, closeTime: true },
    orderBy: openingHoursOrderBy,
  },
  menuItems: {
    where: { archivedAt: null },
    select: menuItemSelect,
    orderBy: menuOrderBy,
  },
} satisfies Prisma.CoffeeShopSelect;

type ShopRowRecord = Prisma.CoffeeShopGetPayload<{
  select: typeof shopRowSelect;
}>;
type ShopDetailRecord = Prisma.CoffeeShopGetPayload<{
  select: typeof shopDetailSelect;
}>;
type MenuItemRecord = Prisma.MenuItemGetPayload<{
  select: typeof menuItemSelect;
}>;

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

function isSuperadmin(actorRole?: string): boolean {
  return (actorRole ?? '').toUpperCase() === 'SUPERADMIN';
}

/**
 * Filtro de pertenencia que acota el conjunto visible de cafeterías: `SUPERADMIN`
 * ve todas y cualquier otro actor solo las que administra como `OWNER`.
 */
function ownershipScopeWhere(
  actorId: string,
  superadmin: boolean,
): Prisma.CoffeeShopWhereInput {
  return superadmin
    ? {}
    : {
        merchantStaff: {
          some: { userId: actorId, role: 'OWNER' as const },
        },
      };
}

function toStatusCounts(
  groups: { status: string; _count: { _all: number } }[],
  staff: number,
  menuItems: number,
) {
  const counts = {
    total: 0,
    active: 0,
    draft: 0,
    suspended: 0,
    staff,
    menuItems,
  };

  for (const group of groups) {
    const amount = group._count._all;
    counts.total += amount;

    if (group.status === 'ACTIVE') {
      counts.active += amount;
    } else if (group.status === 'DRAFT') {
      counts.draft += amount;
    } else if (group.status === 'SUSPENDED') {
      counts.suspended += amount;
    }
  }

  return counts;
}

function formatTime(value: Date): string {
  const hours = String(value.getUTCHours()).padStart(2, '0');
  const minutes = String(value.getUTCMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

function parseTime(value: string): Date {
  const [hours, minutes] = value.split(':').map(Number);
  return new Date(Date.UTC(1970, 0, 1, hours, minutes));
}

function toMenuItemRow(item: MenuItemRecord) {
  return {
    id: item.id,
    name: item.name,
    description: item.description,
    price: item.price.toFixed(2),
    categoryId: item.categoryId,
    categoryName: item.category.name,
    isAvailable: item.isAvailable,
    isFeatured: item.isFeatured,
    sortOrder: item.sortOrder,
    archivedAt: item.archivedAt,
  };
}

function toShopRow(shop: ShopRowRecord) {
  return {
    id: shop.id,
    name: shop.name,
    slug: shop.slug,
    coverUrl: shop.coverUrl,
    address: shop.address,
    neighborhood: shop.neighborhood,
    status: shop.status,
    latitude: shop.latitude.toFixed(6),
    longitude: shop.longitude.toFixed(6),
    staffCount: shop._count.merchantStaff,
    createdAt: shop.createdAt,
  };
}

function toShopDetail(shop: ShopDetailRecord) {
  return {
    ...toShopRow(shop),
    description: shop.description,
    phone: shop.phone,
    whatsapp: shop.whatsapp,
    instagram: shop.instagram,
    openingHours: shop.openingHours.map((row) => ({
      dayOfWeek: row.dayOfWeek,
      open: formatTime(row.openTime),
      close: formatTime(row.closeTime),
    })),
    menu: shop.menuItems.map(toMenuItemRow),
  };
}

@Injectable()
export class CoffeeShopsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: ListCoffeeShopsQueryDto,
    actorId: string,
    actorRole?: string,
  ) {
    const { page, limit, search, status } = query;
    const superadmin = isSuperadmin(actorRole);
    const scopeWhere = ownershipScopeWhere(actorId, superadmin);

    const where: Prisma.CoffeeShopWhereInput = {
      ...scopeWhere,
      ...(status !== undefined ? { status } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { slug: { contains: search, mode: 'insensitive' } },
              { address: { contains: search, mode: 'insensitive' } },
              { neighborhood: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const statusCountsQuery = this.prisma.coffeeShop.groupBy({
      by: ['status'],
      where: scopeWhere,
      orderBy: { status: 'asc' },
      _count: { _all: true },
    });

    const [data, total, statusGroups, staff, menuItems] =
      await this.prisma.$transaction([
        this.prisma.coffeeShop.findMany({
          where,
          select: shopRowSelect,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        this.prisma.coffeeShop.count({ where }),
        statusCountsQuery,
        this.prisma.merchantStaff.count({
          where: { coffeeShop: scopeWhere },
        }),
        this.prisma.menuItem.count({
          where: { coffeeShop: scopeWhere, archivedAt: null },
        }),
      ]);

    return {
      data: data.map(toShopRow),
      total,
      page,
      limit,
      counts: toStatusCounts(statusGroups, staff, menuItems),
    };
  }

  async getById(id: string, actorId: string, actorRole?: string) {
    await this.assertShopAccess(id, actorId, actorRole);

    const shop = await this.prisma.coffeeShop.findUnique({
      where: { id },
      select: shopDetailSelect,
    });

    if (!shop) {
      throw coffeeShopsErrors.notFound();
    }

    return toShopDetail(shop);
  }

  async create(dto: CreateCoffeeShopDto) {
    try {
      const shop = await this.prisma.coffeeShop.create({
        data: {
          name: dto.name,
          slug: dto.slug,
          address: dto.address,
          latitude: dto.latitude.toFixed(6),
          longitude: dto.longitude.toFixed(6),
          ...(dto.coverUrl !== undefined ? { coverUrl: dto.coverUrl } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description }
            : {}),
          ...(dto.neighborhood !== undefined
            ? { neighborhood: dto.neighborhood }
            : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
          ...(dto.whatsapp !== undefined ? { whatsapp: dto.whatsapp } : {}),
          ...(dto.instagram !== undefined ? { instagram: dto.instagram } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
        },
        select: shopDetailSelect,
      });

      return toShopDetail(shop);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw coffeeShopsErrors.slugTaken();
      }
      throw error;
    }
  }

  async update(
    id: string,
    dto: UpdateCoffeeShopDto,
    actorId: string,
    actorRole?: string,
  ) {
    const superadmin = await this.assertShopAccess(id, actorId, actorRole);

    if (!superadmin && dto.status !== undefined) {
      throw coffeeShopsErrors.statusRequiresSuperadmin();
    }

    await this.assertShopExists(id);

    try {
      const shop = await this.prisma.coffeeShop.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.slug !== undefined ? { slug: dto.slug } : {}),
          ...(dto.coverUrl !== undefined ? { coverUrl: dto.coverUrl } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description }
            : {}),
          ...(dto.address !== undefined ? { address: dto.address } : {}),
          ...(dto.neighborhood !== undefined
            ? { neighborhood: dto.neighborhood }
            : {}),
          ...(dto.latitude !== undefined
            ? { latitude: dto.latitude.toFixed(6) }
            : {}),
          ...(dto.longitude !== undefined
            ? { longitude: dto.longitude.toFixed(6) }
            : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
          ...(dto.whatsapp !== undefined ? { whatsapp: dto.whatsapp } : {}),
          ...(dto.instagram !== undefined ? { instagram: dto.instagram } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
        },
        select: shopDetailSelect,
      });

      return toShopDetail(shop);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw coffeeShopsErrors.slugTaken();
      }
      throw error;
    }
  }

  async replaceOpeningHours(
    id: string,
    dto: ReplaceOpeningHoursDto,
    actorId: string,
    actorRole?: string,
  ) {
    await this.assertShopAccess(id, actorId, actorRole);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.coffeeShop.findUnique({
        where: { id },
        select: { id: true },
      });

      if (!existing) {
        throw coffeeShopsErrors.notFound();
      }

      await tx.openingHours.deleteMany({ where: { coffeeShopId: id } });

      if (dto.hours.length > 0) {
        await tx.openingHours.createMany({
          data: dto.hours.map((hour) => ({
            coffeeShopId: id,
            dayOfWeek: hour.dayOfWeek,
            openTime: parseTime(hour.open),
            closeTime: parseTime(hour.close),
          })),
        });
      }

      const shop = await tx.coffeeShop.findUnique({
        where: { id },
        select: shopDetailSelect,
      });

      if (!shop) {
        throw coffeeShopsErrors.notFound();
      }

      return toShopDetail(shop);
    });
  }

  async listCategories() {
    const data = await this.prisma.category.findMany({
      select: { id: true, name: true, slug: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }, { id: 'asc' }],
    });

    return { data };
  }

  async createMenuItem(
    coffeeShopId: string,
    dto: CreateMenuItemDto,
    actorId: string,
    actorRole?: string,
  ) {
    await this.assertShopAccess(coffeeShopId, actorId, actorRole);
    await this.assertShopExists(coffeeShopId);

    try {
      const item = await this.prisma.menuItem.create({
        data: {
          coffeeShopId,
          categoryId: dto.categoryId,
          name: dto.name,
          price: dto.price.toFixed(2),
          ...(dto.description !== undefined
            ? { description: dto.description }
            : {}),
          ...(dto.isAvailable !== undefined
            ? { isAvailable: dto.isAvailable }
            : {}),
          ...(dto.isFeatured !== undefined
            ? { isFeatured: dto.isFeatured }
            : {}),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        },
        select: menuItemSelect,
      });

      return toMenuItemRow(item);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw coffeeShopsErrors.menuItemNameTaken();
      }
      throw error;
    }
  }

  async updateMenuItem(
    coffeeShopId: string,
    itemId: string,
    dto: UpdateMenuItemDto,
    actorId: string,
    actorRole?: string,
  ) {
    await this.assertShopAccess(coffeeShopId, actorId, actorRole);
    await this.assertShopExists(coffeeShopId);

    const existing = await this.prisma.menuItem.findFirst({
      where: { id: itemId, coffeeShopId },
      select: { id: true },
    });

    if (!existing) {
      throw coffeeShopsErrors.menuItemNotFound();
    }

    try {
      const item = await this.prisma.menuItem.update({
        where: { id: existing.id },
        data: {
          ...(dto.categoryId !== undefined
            ? { categoryId: dto.categoryId }
            : {}),
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description }
            : {}),
          ...(dto.price !== undefined ? { price: dto.price.toFixed(2) } : {}),
          ...(dto.isAvailable !== undefined
            ? { isAvailable: dto.isAvailable }
            : {}),
          ...(dto.isFeatured !== undefined
            ? { isFeatured: dto.isFeatured }
            : {}),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        },
        select: menuItemSelect,
      });

      return toMenuItemRow(item);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw coffeeShopsErrors.menuItemNameTaken();
      }
      throw error;
    }
  }

  async archiveMenuItem(
    coffeeShopId: string,
    itemId: string,
    actorId: string,
    actorRole?: string,
  ) {
    await this.assertShopAccess(coffeeShopId, actorId, actorRole);
    await this.assertShopExists(coffeeShopId);

    const existing = await this.prisma.menuItem.findFirst({
      where: { id: itemId, coffeeShopId },
      select: { id: true },
    });

    if (!existing) {
      throw coffeeShopsErrors.menuItemNotFound();
    }

    const item = await this.prisma.menuItem.update({
      where: { id: existing.id },
      data: { archivedAt: new Date() },
      select: menuItemSelect,
    });

    return toMenuItemRow(item);
  }

  /**
   * Resuelve el permiso de administración de una cafetería concreta.
   *
   * `SUPERADMIN` pasa sin pertenencia. Para cualquier otro actor el permiso
   * sale de `MerchantStaff` con rol `OWNER` de esa misma cafetería: una
   * membresía `MANAGER` o `STAFF` no alcanza, y una cafetería ajena responde
   * `403 COFFEE_SHOP_FORBIDDEN` antes de leerla (nunca `404`).
   */
  private async assertShopAccess(
    coffeeShopId: string,
    actorId: string,
    actorRole?: string,
  ): Promise<boolean> {
    if (isSuperadmin(actorRole)) {
      return true;
    }

    const membership = await this.prisma.merchantStaff.findUnique({
      where: {
        userId_coffeeShopId: { userId: actorId, coffeeShopId },
      },
      select: { role: true },
    });

    if (!membership || membership.role !== 'OWNER') {
      throw coffeeShopsErrors.forbidden();
    }

    return false;
  }

  private async assertShopExists(id: string): Promise<void> {
    const shop = await this.prisma.coffeeShop.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!shop) {
      throw coffeeShopsErrors.notFound();
    }
  }
}
