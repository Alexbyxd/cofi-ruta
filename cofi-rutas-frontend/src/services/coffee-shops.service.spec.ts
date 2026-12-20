import { describe, expect, it, vi } from 'vitest';
import {
  CoffeeShopsApiError,
  CoffeeShopsService,
  coffeeShopsErrorMessage,
} from './coffee-shops.service';

const BASE = 'http://localhost:3001/api/v1';

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response;
}

function mockFetch(body: unknown, status = 200): typeof fetch {
  return vi.fn(() =>
    Promise.resolve(jsonResponse(body, status)),
  ) as unknown as typeof fetch;
}

function callsOf(fetchImpl: typeof fetch): Array<[string, RequestInit]> {
  return (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock
    .calls as Array<[string, RequestInit]>;
}

const MENU_ITEM = {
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
};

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

const SHOP_DETAIL = {
  ...SHOP_ROW,
  description: 'Café de especialidad',
  phone: '+591 71234567',
  whatsapp: null,
  instagram: 'cafecentral',
  openingHours: [{ dayOfWeek: 1, open: '08:00', close: '20:00' }],
  menu: [MENU_ITEM],
};

const CATEGORY = { id: 'cat-1', name: 'Clásicos', slug: 'clasicos' };

const STAFF = {
  id: 'ms-1',
  userId: 'u-1',
  coffeeShopId: 'cs-1',
  role: 'OWNER',
  createdAt: '2026-01-15T12:30:00.000Z',
  updatedAt: '2026-01-15T12:30:00.000Z',
  user: {
    id: 'u-1',
    email: 'ana@cofi.bo',
    fullName: 'Ana Quispe',
    avatarUrl: null,
  },
};

describe('CoffeeShopsService', () => {
  it('lists coffee shops with filters, credentials and omits empty filters', async () => {
    const counts = {
      total: 22,
      active: 18,
      draft: 2,
      suspended: 2,
      staff: 4,
      menuItems: 154,
    };
    const fetchImpl = mockFetch({
      data: [SHOP_ROW],
      total: 1,
      page: 1,
      limit: 20,
      counts,
    });
    const service = new CoffeeShopsService(BASE, fetchImpl);

    const response = await service.listCoffeeShops({
      search: '  centro  ',
      status: 'ACTIVE',
      page: 1,
      limit: 20,
    });
    expect(response.data).toHaveLength(1);
    expect(response.total).toBe(1);
    expect(response.counts).toEqual(counts);

    const [url, init] = callsOf(fetchImpl)[0];
    const first = new URL(url);
    expect(first.origin + first.pathname).toBe(`${BASE}/admin/coffee-shops`);
    expect(first.searchParams.get('search')).toBe('centro');
    expect(first.searchParams.get('status')).toBe('ACTIVE');
    expect(first.searchParams.get('page')).toBe('1');
    expect(first.searchParams.get('limit')).toBe('20');
    expect(init.credentials).toBe('include');

    await service.listCoffeeShops({ search: '   ' });
    const blank = new URL(callsOf(fetchImpl)[1][0]);
    expect(blank.searchParams.has('search')).toBe(false);
    expect(blank.searchParams.has('status')).toBe(false);
    expect(blank.searchParams.has('page')).toBe(false);
    expect(blank.searchParams.has('limit')).toBe(false);
  });

  it('gets the detail, creates, updates and replaces opening hours', async () => {
    const detailFetch = mockFetch(SHOP_DETAIL);
    const service = new CoffeeShopsService(BASE, detailFetch);

    const detail = await service.getCoffeeShop('cs-1');
    expect(detail.openingHours[0].dayOfWeek).toBe(1);
    expect(callsOf(detailFetch)[0][0]).toBe(`${BASE}/admin/coffee-shops/cs-1`);

    const createPayload = {
      name: 'Café Central',
      slug: 'cafe-central',
      address: 'Calle Bolívar 123',
      latitude: -17.966667,
      longitude: -67.116667,
    };
    await service.createCoffeeShop(createPayload);
    const [createUrl, createInit] = callsOf(detailFetch)[1];
    expect(createUrl).toBe(`${BASE}/admin/coffee-shops`);
    expect(createInit.method).toBe('POST');
    expect(JSON.parse(String(createInit.body))).toEqual(createPayload);

    await service.updateCoffeeShop('cs-1', { name: 'Café Nuevo' });
    const [updateUrl, updateInit] = callsOf(detailFetch)[2];
    expect(updateUrl).toBe(`${BASE}/admin/coffee-shops/cs-1`);
    expect(updateInit.method).toBe('PATCH');
    expect(JSON.parse(String(updateInit.body))).toEqual({ name: 'Café Nuevo' });

    const hours = {
      hours: [{ dayOfWeek: 1, open: '08:00', close: '20:00' }],
    };
    const afterHours = await service.replaceOpeningHours('cs-1', hours);
    expect(afterHours.openingHours).toHaveLength(1);
    const [hoursUrl, hoursInit] = callsOf(detailFetch)[3];
    expect(hoursUrl).toBe(`${BASE}/admin/coffee-shops/cs-1/opening-hours`);
    expect(hoursInit.method).toBe('PUT');
    expect(JSON.parse(String(hoursInit.body))).toEqual(hours);
  });

  it('returns the categories list payload', async () => {
    const fetchImpl = mockFetch({ data: [CATEGORY] });
    const service = new CoffeeShopsService(BASE, fetchImpl);

    const categories = await service.listCategories();
    expect(categories).toEqual([CATEGORY]);
    expect(callsOf(fetchImpl)[0][0]).toBe(`${BASE}/admin/categories`);
  });

  it('creates, updates and archives menu items', async () => {
    const fetchImpl = mockFetch(MENU_ITEM);
    const service = new CoffeeShopsService(BASE, fetchImpl);

    await service.createMenuItem('cs-1', {
      categoryId: 'cat-1',
      name: 'Espresso',
      price: 15.5,
    });
    const [createUrl, createInit] = callsOf(fetchImpl)[0];
    expect(createUrl).toBe(`${BASE}/admin/coffee-shops/cs-1/menu`);
    expect(createInit.method).toBe('POST');

    await service.updateMenuItem('cs-1', 'mi-1', { isAvailable: false });
    const [updateUrl, updateInit] = callsOf(fetchImpl)[1];
    expect(updateUrl).toBe(`${BASE}/admin/coffee-shops/cs-1/menu/mi-1`);
    expect(updateInit.method).toBe('PATCH');

    const archived = await service.archiveMenuItem('cs-1', 'mi-1');
    expect(archived.id).toBe('mi-1');
    const [archiveUrl, archiveInit] = callsOf(fetchImpl)[2];
    expect(archiveUrl).toBe(`${BASE}/admin/coffee-shops/cs-1/menu/mi-1`);
    expect(archiveInit.method).toBe('DELETE');
  });

  it('lists, adds, updates and removes staff through the merchants API', async () => {
    const listFetch = mockFetch({ data: [STAFF] });
    const service = new CoffeeShopsService(BASE, listFetch);

    const staff = await service.listStaff('cs-1');
    expect(staff).toHaveLength(1);
    expect(staff[0].user.email).toBe('ana@cofi.bo');
    expect(callsOf(listFetch)[0][0]).toBe(`${BASE}/merchants/cs-1/staff`);

    const singleFetch = mockFetch(STAFF);
    const singleService = new CoffeeShopsService(BASE, singleFetch);

    await singleService.addStaff('cs-1', {
      email: 'ana@cofi.bo',
      role: 'MANAGER',
    });
    const [addUrl, addInit] = callsOf(singleFetch)[0];
    expect(addUrl).toBe(`${BASE}/merchants/cs-1/staff`);
    expect(addInit.method).toBe('POST');
    expect(JSON.parse(String(addInit.body))).toEqual({
      email: 'ana@cofi.bo',
      role: 'MANAGER',
    });

    await singleService.updateStaffRole('cs-1', 'u-1', { role: 'STAFF' });
    const [roleUrl, roleInit] = callsOf(singleFetch)[1];
    expect(roleUrl).toBe(`${BASE}/merchants/cs-1/staff/u-1`);
    expect(roleInit.method).toBe('PATCH');

    const removeFetch = mockFetch({
      message: 'La cuenta ya no forma parte del personal',
      userId: 'u-1',
    });
    const removeService = new CoffeeShopsService(BASE, removeFetch);
    await removeService.removeStaff('cs-1', 'u-1');
    const [removeUrl, removeInit] = callsOf(removeFetch)[0];
    expect(removeUrl).toBe(`${BASE}/merchants/cs-1/staff/u-1`);
    expect(removeInit.method).toBe('DELETE');
  });

  it('keeps the backend code and a Spanish message per domain error', async () => {
    const cases: Array<[number, string, string]> = [
      [409, 'COFFEE_SHOP_SLUG_TAKEN', 'slug'],
      [403, 'STATUS_REQUIRES_SUPERADMIN', 'SUPERADMIN'],
      [403, 'COFFEE_SHOP_FORBIDDEN', 'permiso'],
      [404, 'COFFEE_SHOP_NOT_FOUND', 'no existe'],
      [409, 'MENU_ITEM_NAME_TAKEN', 'nombre'],
      [404, 'MENU_ITEM_NOT_FOUND', 'ítem'],
      [409, 'LAST_OWNER_PROTECTED', 'dueño'],
      [400, 'MERCHANT_ROLE_NOT_ASSIGNABLE', 'OWNER'],
      [409, 'MERCHANT_STAFF_ALREADY_EXISTS', 'ya forma parte'],
      [404, 'USER_NOT_FOUND', 'correo'],
    ];

    for (const [status, code, expected] of cases) {
      const fetchImpl = mockFetch({ code, message: 'backend' }, status);
      const service = new CoffeeShopsService(BASE, fetchImpl);

      let caught: unknown;
      try {
        await service.listCoffeeShops();
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(CoffeeShopsApiError);
      const apiError = caught as CoffeeShopsApiError;
      expect(apiError.status).toBe(status);
      expect(apiError.code).toBe(code);
      expect(coffeeShopsErrorMessage(apiError)).toContain(expected);
    }
  });

  it('exposes the first field error of a 400 validation body', async () => {
    const fetchImpl = mockFetch(
      {
        code: 'VALIDATION_ERROR',
        message: 'Datos inválidos',
        errors: [
          { field: 'name', message: 'El nombre es obligatorio' },
          { field: 'address', message: 'La dirección es obligatoria' },
        ],
      },
      400,
    );
    const service = new CoffeeShopsService(BASE, fetchImpl);

    let caught: unknown;
    try {
      await service.createCoffeeShop({
        name: '',
        slug: 'cafe-central',
        address: 'Calle 1',
        latitude: -17.9,
        longitude: -67.1,
      });
    } catch (error) {
      caught = error;
    }

    const apiError = caught as CoffeeShopsApiError;
    expect(apiError.fieldErrors).toEqual({
      name: 'El nombre es obligatorio',
      address: 'La dirección es obligatoria',
    });
    expect(coffeeShopsErrorMessage(apiError)).toBe('El nombre es obligatorio');
  });
});
