import type { ZodTypeAny } from 'zod';
import {
  userRowSchema,
  usersListResponseSchema,
  type CreateUserPayload,
  type ListUsersQuery,
  type UpdateUserPayload,
  type UserRow,
  type UsersListResponse,
} from '../types/users';

export const DEFAULT_USERS_API_URL = 'http://localhost:3001/api/v1';

export interface UsersApiFieldError {
  field: string;
  message: string;
}

/**
 * Error HTTP del módulo de usuarios. Conserva el `code` de dominio del backend
 * (`USER_EMAIL_TAKEN`, `LAST_SUPERADMIN_PROTECTED`, `CANNOT_MODIFY_SELF`,
 * `USER_NOT_FOUND`) y los `errors` de campo de un `400` para que la UI muestre
 * el mensaje correcto sin mirar el status a ciegas.
 */
export class UsersApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly errors: UsersApiFieldError[];
  readonly body: unknown;

  constructor(status: number, body: unknown) {
    const record =
      body && typeof body === 'object' ? (body as Record<string, unknown>) : null;
    const backendMessage =
      record && typeof record.message === 'string' ? record.message : null;

    super(backendMessage || `Error ${status}`);
    this.name = 'UsersApiError';
    this.status = status;
    this.body = body;
    this.code =
      record && typeof record.code === 'string' ? record.code : null;
    this.errors =
      record && Array.isArray(record.errors)
        ? record.errors.filter(
            (entry): entry is UsersApiFieldError =>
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

const USER_ERROR_MESSAGES: Record<string, string> = {
  USER_EMAIL_TAKEN: 'Ese correo ya está registrado.',
  LAST_SUPERADMIN_PROTECTED:
    'No se puede dejar el sistema sin ningún SUPERADMIN activo.',
  CANNOT_MODIFY_SELF:
    'No podés desactivar tu propia cuenta ni quitarte el rol SUPERADMIN.',
  USER_NOT_FOUND: 'El usuario no existe o ya no está disponible.',
};

/** Traduce un error del servicio a un mensaje accionable para el panel. */
export function usersErrorMessage(error: unknown): string {
  if (error instanceof UsersApiError) {
    if (error.code && USER_ERROR_MESSAGES[error.code]) {
      return USER_ERROR_MESSAGES[error.code];
    }
    if (error.status === 400 && error.errors.length > 0) {
      return error.errors[0].message;
    }
    if (error.message) return error.message;
    if (error.status === 403) {
      return 'No tenés permisos de SUPERADMIN para gestionar usuarios.';
    }
    return `No se pudo completar la operación (${error.status}).`;
  }

  if (error instanceof Error && error.message) return error.message;

  return 'No se pudo completar la operación. Intentá de nuevo.';
}

export interface IUsersService {
  listUsers(query?: ListUsersQuery): Promise<UsersListResponse>;
  createUser(payload: CreateUserPayload): Promise<UserRow>;
  updateUser(id: string, payload: UpdateUserPayload): Promise<UserRow>;
}

export class UsersService implements IUsersService {
  private readonly baseUrl: string;
  private readonly fetchImpl?: typeof fetch;

  constructor(baseUrl?: string, fetchImpl?: typeof fetch) {
    const resolved =
      baseUrl || process.env.NEXT_PUBLIC_API_URL || DEFAULT_USERS_API_URL;
    this.baseUrl = resolved.replace(/\/+$/, '');
    this.fetchImpl = fetchImpl;
  }

  private buildListUrl(query: ListUsersQuery = {}): string {
    const url = new URL(`${this.baseUrl}/admin/users`);
    const search = query.search?.trim();

    if (search) url.searchParams.set('search', search);
    if (query.role) url.searchParams.set('role', query.role);
    if (query.isActive !== undefined) {
      url.searchParams.set('isActive', String(query.isActive));
    }
    if (query.page !== undefined) {
      url.searchParams.set('page', String(query.page));
    }
    if (query.limit !== undefined) {
      url.searchParams.set('limit', String(query.limit));
    }

    return url.toString();
  }

  private async request<T>(
    url: string,
    schema: ZodTypeAny,
    init: RequestInit = {},
  ): Promise<T> {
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
      throw new UsersApiError(response.status, body);
    }

    const data: unknown = await response.json();
    return schema.parse(data) as T;
  }

  async listUsers(query?: ListUsersQuery): Promise<UsersListResponse> {
    return this.request<UsersListResponse>(
      this.buildListUrl(query ?? {}),
      usersListResponseSchema,
    );
  }

  async createUser(payload: CreateUserPayload): Promise<UserRow> {
    return this.request<UserRow>(
      `${this.baseUrl}/admin/users`,
      userRowSchema,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  }

  async updateUser(
    id: string,
    payload: UpdateUserPayload,
  ): Promise<UserRow> {
    return this.request<UserRow>(
      `${this.baseUrl}/admin/users/${encodeURIComponent(id)}`,
      userRowSchema,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
  }
}

export const usersService = new UsersService();
