import { describe, expect, it } from 'vitest';
import {
  coffeeShopDetailSchema,
  coffeeShopRowSchema,
  coffeeShopsListResponseSchema,
  createCoffeeShopPayloadSchema,
  createMenuItemPayloadSchema,
  createStaffPayloadSchema,
  openingHoursPayloadSchema,
  updateCoffeeShopPayloadSchema,
  updateMenuItemPayloadSchema,
  updateStaffPayloadSchema,
} from './coffee-shops';

const SHOP_ROW = {
  id: 'cs-1',
  name: 'Café Central',
  slug: 'cafe-central',
  address: 'Calle Bolívar 123',
  neighborhood: 'Centro',
  status: 'ACTIVE',
  latitude: '-17.966667',
  longitude: '-67.116667',
  staffCount: 2,
  createdAt: '2026-01-15T12:30:00.000Z',
};

function firstErrorMessage(result: {
  success: boolean;
  error?: { issues: Array<{ path: PropertyKey[]; message: string }> };
}): string {
  return result.success ? '' : (result.error?.issues[0]?.message ?? '');
}

describe('Tipos de cafeterías', () => {
  it('parses a coffee shop row with decimal strings or numbers', () => {
    const parsed = coffeeShopRowSchema.parse({
      ...SHOP_ROW,
      latitude: -17.966667,
      longitude: -67.116667,
    });

    expect(parsed.name).toBe('Café Central');
    expect(parsed.latitude).toBe(-17.966667);
    expect(parsed.staffCount).toBe(2);
  });

  it('requires slug fallback fields on the row', () => {
    const withoutSlug: Partial<typeof SHOP_ROW> = { ...SHOP_ROW };
    delete withoutSlug.slug;
    expect(coffeeShopRowSchema.safeParse(withoutSlug).success).toBe(false);
  });

  it('parses a detail with opening hours and menu items', () => {
    const parsed = coffeeShopDetailSchema.parse({
      ...SHOP_ROW,
      description: 'Café de especialidad',
      phone: '+591 71234567',
      whatsapp: null,
      instagram: 'cafecentral',
      openingHours: [{ dayOfWeek: 1, open: '08:00', close: '20:00' }],
      menu: [
        {
          id: 'mi-1',
          name: 'Espresso',
          description: null,
          price: '15.5',
          categoryId: 'cat-1',
          categoryName: 'Clásicos',
          isAvailable: true,
          isFeatured: false,
          sortOrder: 1,
          archivedAt: null,
        },
      ],
    });

    expect(parsed.openingHours).toHaveLength(1);
    expect(parsed.menu[0].name).toBe('Espresso');
    expect(parsed.menu[0].archivedAt).toBeNull();
  });

  it('accepts a valid create payload and rejects missing base fields in Spanish', () => {
    const valid = createCoffeeShopPayloadSchema.safeParse({
      name: 'Café Central',
      slug: 'cafe-central',
      address: 'Calle Bolívar 123, Oruro',
      latitude: -17.966667,
      longitude: -67.116667,
    });
    expect(valid.success).toBe(true);

    const missing = createCoffeeShopPayloadSchema.safeParse({
      name: '',
      slug: 'Cafe Central',
      address: '',
      longitude: -67.116667,
    });
    expect(missing.success).toBe(false);
    const messages = missing.success
      ? []
      : missing.error.issues.map((issue) => `${String(issue.path[0])}:${issue.message}`);
    expect(messages.join(' | ')).toContain('nombre');
    expect(messages.join(' | ')).toContain('dirección');
    expect(messages.join(' | ')).toContain('slug');
    expect(messages.join(' | ')).toContain('latitud');
  });

  it('rejects an out-of-range latitude with a Spanish message', () => {
    const result = createCoffeeShopPayloadSchema.safeParse({
      name: 'Café Central',
      slug: 'cafe-central',
      address: 'Calle Bolívar 123',
      latitude: 200,
      longitude: -67.116667,
    });
    expect(result.success).toBe(false);
    expect(
      result.success
        ? ''
        : result.error.issues.find((issue) => issue.path[0] === 'latitude')
            ?.message,
    ).toContain('90');
  });

  it('accepts partial updates including status', () => {
    expect(updateCoffeeShopPayloadSchema.safeParse({ name: 'Otro' }).success).toBe(
      true,
    );
    expect(
      updateCoffeeShopPayloadSchema.safeParse({ status: 'SUSPENDED' }).success,
    ).toBe(true);
    expect(
      updateCoffeeShopPayloadSchema.safeParse({ status: 'DELETED' }).success,
    ).toBe(false);
  });

  it('validates the opening hours payload: day 1..7 and HH:MM times', () => {
    const valid = openingHoursPayloadSchema.safeParse({
      hours: [{ dayOfWeek: 1, open: '08:00', close: '20:00' }],
    });
    expect(valid.success).toBe(true);

    expect(
      openingHoursPayloadSchema.safeParse({
        hours: [{ dayOfWeek: 8, open: '08:00', close: '20:00' }],
      }).success,
    ).toBe(false);
    expect(
      openingHoursPayloadSchema.safeParse({
        hours: [{ dayOfWeek: 0, open: '08:00', close: '20:00' }],
      }).success,
    ).toBe(false);

    const badTime = openingHoursPayloadSchema.safeParse({
      hours: [{ dayOfWeek: 3, open: '8:00', close: '20:00' }],
    });
    expect(badTime.success).toBe(false);
    expect(firstErrorMessage(badTime)).toContain('HH:MM');

    expect(
      openingHoursPayloadSchema.safeParse({
        hours: [{ dayOfWeek: 3, open: '08:00', close: '24:30' }],
      }).success,
    ).toBe(false);
  });

  it('validates menu items: category and price are required', () => {
    expect(
      createMenuItemPayloadSchema.safeParse({
        categoryId: 'cat-1',
        name: 'Espresso',
        price: 15.5,
        isAvailable: true,
        isFeatured: false,
        sortOrder: 1,
      }).success,
    ).toBe(true);

    const missingCategory = createMenuItemPayloadSchema.safeParse({
      categoryId: '',
      name: 'Espresso',
      price: 15.5,
    });
    expect(missingCategory.success).toBe(false);
    expect(
      firstErrorMessage(missingCategory),
    ).toContain('categoría');

    const stringPrice = createMenuItemPayloadSchema.safeParse({
      categoryId: 'cat-1',
      name: 'Espresso',
      price: '15.50',
    });
    expect(stringPrice.success).toBe(false);
    expect(firstErrorMessage(stringPrice)).toContain('precio');

    const negativePrice = createMenuItemPayloadSchema.safeParse({
      categoryId: 'cat-1',
      name: 'Espresso',
      price: -1,
    });
    expect(negativePrice.success).toBe(false);
    expect(firstErrorMessage(negativePrice)).toContain('negativo');

    expect(
      createMenuItemPayloadSchema.safeParse({
        categoryId: 'cat-1',
        name: 'Espresso',
        price: 15.5,
        sortOrder: 1.5,
      }).success,
    ).toBe(false);

    expect(
      updateMenuItemPayloadSchema.safeParse({ isAvailable: false }).success,
    ).toBe(true);
  });

  it('validates staff payloads: MANAGER/STAFF only and email normalized', () => {
    const parsed = createStaffPayloadSchema.safeParse({
      email: '  Ana@Cofi.BO ',
      role: 'MANAGER',
    });
    expect(parsed.success).toBe(true);
    expect(parsed.success ? parsed.data.email : '').toBe('ana@cofi.bo');

    const ownerRole = createStaffPayloadSchema.safeParse({
      email: 'ana@cofi.bo',
      role: 'OWNER',
    });
    expect(ownerRole.success).toBe(false);
    expect(firstErrorMessage(ownerRole)).toContain('MANAGER o STAFF');

    const badEmail = createStaffPayloadSchema.safeParse({
      email: 'no-es-correo',
      role: 'STAFF',
    });
    expect(badEmail.success).toBe(false);
    expect(firstErrorMessage(badEmail)).toContain('correo');

    expect(updateStaffPayloadSchema.safeParse({ role: 'STAFF' }).success).toBe(
      true,
    );
    expect(updateStaffPayloadSchema.safeParse({ role: 'OWNER' }).success).toBe(
      false,
    );
  });

  it('parses the list response with the additive counts block', () => {
    const parsed = coffeeShopsListResponseSchema.parse({
      data: [SHOP_ROW],
      total: 1,
      page: 1,
      limit: 20,
      counts: {
        total: 22,
        active: 18,
        draft: 2,
        suspended: 2,
        staff: 4,
        menuItems: 154,
      },
    });

    expect(parsed.total).toBe(1);
    expect(parsed.counts).toEqual({
      total: 22,
      active: 18,
      draft: 2,
      suspended: 2,
      staff: 4,
      menuItems: 154,
    });
  });
});
