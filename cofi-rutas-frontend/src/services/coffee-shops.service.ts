import type { ZodTypeAny } from 'zod';
import {
  categoriesListResponseSchema,
  coffeeShopDetailSchema,
  coffeeShopsListResponseSchema,
  menuItemRowSchema,
  staffListResponseSchema,
  staffMemberRowSchema,
  type CategoriesListResponse,
  type CategoryRow,
  type CoffeeShopDetail,
  type CoffeeShopsListQuery,
  type CoffeeShopsListResponse,
  type CreateCoffeeShopPayload,
  type CreateMenuItemPayload,
  type CreateStaffPayload,
  type MenuItemRow,
  type OpeningHoursPayload,
  type StaffListResponse,
  type StaffMemberRow,
  type UpdateCoffeeShopPayload,
  type UpdateMenuItemPayload,
  type UpdateStaffPayload,
} from '../types/coffee-shops';

export const DEFAULT_COFFEE_SHOPS_API_URL = 'http://localhost:3001/api/v1';

export interface CoffeeShopsApiFieldError {
  field: string;
  message: string;
}

/**
 * Error HTTP del módulo de cafeterías. Conserva el `code` de dominio del
 * backend (`COFFEE_SHOP_NOT_FOUND`, `COFFEE_SHOP_SLUG_TAKEN`,
 * `COFFEE_SHOP_FORBIDDEN`, `STATUS_REQUIRES_SUPERADMIN`, `MENU_ITEM_NOT_FOUND`,
 * `MENU_ITEM_NAME_TAKEN` y los del staff de `merchants`) y los `errors` de campo
 * de un `400` para que la UI muestre el mensaje correcto sin mirar el status a
 * ciegas.
 */
export class CoffeeShopsApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly errors: CoffeeShopsApiFieldError[];
  readonly body: unknown;

  constructor(status: number, body: unknown) {
    const record =
      body && typeof body === 'object' ? (body as Record<string, unknown>) : null;
    const backendMessage =
      record && typeof record.message === 'string' ? record.message : null;

    super(backendMessage || `Error ${status}`);
    this.name = 'CoffeeShopsApiError';
    this.status = status;
    this.body = body;
    this.code = record && typeof record.code === 'string' ? record.code : null;
    this.errors =
      record && Array.isArray(record.errors)
        ? record.errors.filter(
            (entry): entry is CoffeeShopsApiFieldError =>
              !!entry &&
              typeof entry === 'object' &&
              typeof (entry as Record<string, unknown>).field === 'string' &&
              typeof (entry as Record<string, unknown>).message === 'string',
          )
        : [];
  }

  /** Mapa `campo -> mensaje` de un `400` de validación. */
  get fieldErrors(): Record<string, string> {
    return this.errors.reduce<Record<string, string>>((accumulator, entry) => {
      if (!accumulator[entry.field]) {
        accumulator[entry.field] = entry.message;
      }
      return accumulator;
    }, {});
  }
}

const COFFEE_SHOP_ERROR_MESSAGES: Record<string, string> = {
  COFFEE_SHOP_NOT_FOUND: 'La cafetería no existe o ya no está disponible.',
  COFFEE_SHOP_SLUG_TAKEN: 'Ese slug ya está en uso por otra cafetería.',
  COFFEE_SHOP_FORBIDDEN:
    'No tenés permiso para administrar esta cafetería.',
  STATUS_REQUIRES_SUPERADMIN:
    'Solo un SUPERADMIN puede cambiar el estado de una cafetería.',
  MENU_ITEM_NOT_FOUND:
    'El ítem del menú no existe o ya no está disponible.',
  MENU_ITEM_NAME_TAKEN:
    'Ya hay un ítem con ese nombre en esta cafetería.',
  MERCHANT_NOT_FOUND: 'La cafetería no existe o ya no está disponible.',
  MERCHANT_ROLE_NOT_ASSIGNABLE:
    'El rol OWNER no se asigna desde acá: la propiedad se transfiere con otra operación.',
  LAST_OWNER_PROTECTED: 'El comercio no puede quedar sin dueño.',
  MERCHANT_STAFF_ALREADY_EXISTS:
    'Esa cuenta ya forma parte del personal de esta cafetería.',
  MERCHANT_STAFF_NOT_FOUND:
    'La cuenta ya no forma parte del personal de esta cafetería.',
  USER_NOT_FOUND: 'No existe una cuenta con ese correo.',
};

/** Traduce un error del servicio a un mensaje accionable para el panel. */
export function coffeeShopsErrorMessage(error: unknown): string {
  if (error instanceof CoffeeShopsApiError) {
    if (error.code && COFFEE_SHOP_ERROR_MESSAGES[error.code]) {
      return COFFEE_SHOP_ERROR_MESSAGES[error.code];
    }
    if (error.status === 400 && error.errors.length > 0) {
      return error.errors[0].message;
    }
    if (error.message) return error.message;
    if (error.status === 403) {
      return 'No tenés permisos para administrar las cafeterías.';
    }
    return `No se pudo completar la operación (${error.status}).`;
  }

  if (error instanceof Error && error.message) return error.message;

  return 'No se pudo completar la operación. Intentá de nuevo.';
}

export interface ICoffeeShopsService {
  /**
   * Listado paginado. La respuesta incluye `counts` (totales por estado sobre
   * todo lo visible para el actor), que no se ve afectado por los filtros.
   */
  listCoffeeShops(
    query?: CoffeeShopsListQuery,
  ): Promise<CoffeeShopsListResponse>;
  getCoffeeShop(id: string): Promise<CoffeeShopDetail>;
  createCoffeeShop(payload: CreateCoffeeShopPayload): Promise<CoffeeShopDetail>;
  updateCoffeeShop(
    id: string,
    payload: UpdateCoffeeShopPayload,
  ): Promise<CoffeeShopDetail>;
  replaceOpeningHours(
    id: string,
    payload: OpeningHoursPayload,
  ): Promise<CoffeeShopDetail>;
  listCategories(): Promise<CategoryRow[]>;
  createMenuItem(
    coffeeShopId: string,
    payload: CreateMenuItemPayload,
  ): Promise<MenuItemRow>;
  updateMenuItem(
    coffeeShopId: string,
    itemId: string,
    payload: UpdateMenuItemPayload,
  ): Promise<MenuItemRow>;
  archiveMenuItem(coffeeShopId: string, itemId: string): Promise<MenuItemRow>;
  listStaff(coffeeShopId: string): Promise<StaffMemberRow[]>;
  addStaff(
    coffeeShopId: string,
    payload: CreateStaffPayload,
  ): Promise<StaffMemberRow>;
  updateStaffRole(
    coffeeShopId: string,
    userId: string,
    payload: UpdateStaffPayload,
  ): Promise<StaffMemberRow>;
  removeStaff(coffeeShopId: string, userId: string): Promise<void>;
}

export class CoffeeShopsService implements ICoffeeShopsService {
  private readonly baseUrl: string;
  private readonly fetchImpl?: typeof fetch;

  constructor(baseUrl?: string, fetchImpl?: typeof fetch) {
    const resolved =
      baseUrl || process.env.NEXT_PUBLIC_API_URL || DEFAULT_COFFEE_SHOPS_API_URL;
    this.baseUrl = resolved.replace(/\/+$/, '');
    this.fetchImpl = fetchImpl;
  }

  private buildListUrl(query: CoffeeShopsListQuery = {}): string {
    // El schema del backend es estricto: un `search=` vacío o un `status`
    // ausente no pueden viajar como query string.
    const url = new URL(`${this.baseUrl}/admin/coffee-shops`);
    const search = query.search?.trim();

    if (search) url.searchParams.set('search', search);
    if (query.status) url.searchParams.set('status', query.status);
    if (query.page !== undefined) {
      url.searchParams.set('page', String(query.page));
    }
    if (query.limit !== undefined) {
      url.searchParams.set('limit', String(query.limit));
    }

    return url.toString();
  }

  private async send(url: string, init: RequestInit = {}): Promise<unknown> {
    const doFetch = this.fetchImpl ?? fetch;
    const response = await doFetch(url, {
      ...init,
      credentials: 'include',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });

    if (!response.ok) {
      let body: unknown = null;
      try {
        body = await response.json();
      } catch {
        body = null;
      }
      throw new CoffeeShopsApiError(response.status, body);
    }

    if (response.status === 204) return null;

    try {
      return await response.json();
    } catch {
      return null;
    }
  }

  private async request<T>(
    url: string,
    schema: ZodTypeAny,
    init: RequestInit = {},
  ): Promise<T> {
    const data = await this.send(url, init);
    return schema.parse(data) as T;
  }

  async listCoffeeShops(
    query?: CoffeeShopsListQuery,
  ): Promise<CoffeeShopsListResponse> {
    return this.request<CoffeeShopsListResponse>(
      this.buildListUrl(query ?? {}),
      coffeeShopsListResponseSchema,
    );
  }

  async getCoffeeShop(id: string): Promise<CoffeeShopDetail> {
    return this.request<CoffeeShopDetail>(
      `${this.baseUrl}/admin/coffee-shops/${encodeURIComponent(id)}`,
      coffeeShopDetailSchema,
    );
  }

  async createCoffeeShop(
    payload: CreateCoffeeShopPayload,
  ): Promise<CoffeeShopDetail> {
    return this.request<CoffeeShopDetail>(
      `${this.baseUrl}/admin/coffee-shops`,
      coffeeShopDetailSchema,
      { method: 'POST', body: JSON.stringify(payload) },
    );
  }

  async updateCoffeeShop(
    id: string,
    payload: UpdateCoffeeShopPayload,
  ): Promise<CoffeeShopDetail> {
    return this.request<CoffeeShopDetail>(
      `${this.baseUrl}/admin/coffee-shops/${encodeURIComponent(id)}`,
      coffeeShopDetailSchema,
      { method: 'PATCH', body: JSON.stringify(payload) },
    );
  }

  async replaceOpeningHours(
    id: string,
    payload: OpeningHoursPayload,
  ): Promise<CoffeeShopDetail> {
    return this.request<CoffeeShopDetail>(
      `${this.baseUrl}/admin/coffee-shops/${encodeURIComponent(id)}/opening-hours`,
      coffeeShopDetailSchema,
      { method: 'PUT', body: JSON.stringify(payload) },
    );
  }

  async listCategories(): Promise<CategoryRow[]> {
    const response = await this.request<CategoriesListResponse>(
      `${this.baseUrl}/admin/categories`,
      categoriesListResponseSchema,
    );
    return response.data;
  }

  async createMenuItem(
    coffeeShopId: string,
    payload: CreateMenuItemPayload,
  ): Promise<MenuItemRow> {
    return this.request<MenuItemRow>(
      `${this.baseUrl}/admin/coffee-shops/${encodeURIComponent(coffeeShopId)}/menu`,
      menuItemRowSchema,
      { method: 'POST', body: JSON.stringify(payload) },
    );
  }

  async updateMenuItem(
    coffeeShopId: string,
    itemId: string,
    payload: UpdateMenuItemPayload,
  ): Promise<MenuItemRow> {
    return this.request<MenuItemRow>(
      `${this.baseUrl}/admin/coffee-shops/${encodeURIComponent(coffeeShopId)}/menu/${encodeURIComponent(itemId)}`,
      menuItemRowSchema,
      { method: 'PATCH', body: JSON.stringify(payload) },
    );
  }

  async archiveMenuItem(
    coffeeShopId: string,
    itemId: string,
  ): Promise<MenuItemRow> {
    return this.request<MenuItemRow>(
      `${this.baseUrl}/admin/coffee-shops/${encodeURIComponent(coffeeShopId)}/menu/${encodeURIComponent(itemId)}`,
      menuItemRowSchema,
      { method: 'DELETE' },
    );
  }

  async listStaff(coffeeShopId: string): Promise<StaffMemberRow[]> {
    const response = await this.request<StaffListResponse>(
      `${this.baseUrl}/merchants/${encodeURIComponent(coffeeShopId)}/staff`,
      staffListResponseSchema,
    );
    return response.data;
  }

  async addStaff(
    coffeeShopId: string,
    payload: CreateStaffPayload,
  ): Promise<StaffMemberRow> {
    return this.request<StaffMemberRow>(
      `${this.baseUrl}/merchants/${encodeURIComponent(coffeeShopId)}/staff`,
      staffMemberRowSchema,
      { method: 'POST', body: JSON.stringify(payload) },
    );
  }

  async updateStaffRole(
    coffeeShopId: string,
    userId: string,
    payload: UpdateStaffPayload,
  ): Promise<StaffMemberRow> {
    return this.request<StaffMemberRow>(
      `${this.baseUrl}/merchants/${encodeURIComponent(coffeeShopId)}/staff/${encodeURIComponent(userId)}`,
      staffMemberRowSchema,
      { method: 'PATCH', body: JSON.stringify(payload) },
    );
  }

  async removeStaff(coffeeShopId: string, userId: string): Promise<void> {
    await this.send(
      `${this.baseUrl}/merchants/${encodeURIComponent(coffeeShopId)}/staff/${encodeURIComponent(userId)}`,
      { method: 'DELETE' },
    );
  }
}

export const coffeeShopsService = new CoffeeShopsService();
