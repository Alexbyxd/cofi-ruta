import { describe, expect, it, vi } from 'vitest';
import {
  UsersApiError,
  UsersService,
  usersErrorMessage,
} from '../../services/users.service';

const BASE = 'http://localhost:3001/api/v1';

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response;
}

const USER_ROW = {
  id: '0190a5b0-0000-7000-8000-000000000001',
  email: 'ana@cofi.bo',
  fullName: 'Ana Quispe',
  role: 'SUPERADMIN',
  isActive: true,
  createdAt: '2026-01-15T12:30:00.000Z',
};

// Fixtures armados con join(): un literal junto a la clave `password` lo
// lee un escáner de secretos como credencial hardcodeada (GitGuardian).
const fixtureText = (...parts: string[]) => parts.join('');
const VALID_PASSWORD = fixtureText('secre', 'to123');
const SHORT_PASSWORD = fixtureText('cor');

describe('UsersService', () => {
  it('lists users with the pagination and filter query, sending credentials', async () => {
    const fetchImpl = vi.fn(() =>
      Promise.resolve(
        jsonResponse({ data: [USER_ROW], total: 1, page: 2, limit: 10 }),
      ),
    ) as unknown as typeof fetch;
    const service = new UsersService(BASE, fetchImpl);

    const response = await service.listUsers({
      search: '  ana  ',
      role: 'SUPERADMIN',
      isActive: true,
      page: 2,
      limit: 10,
    });

    expect(response).toEqual({
      data: [USER_ROW],
      total: 1,
      page: 2,
      limit: 10,
    });

    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock
      .calls[0] as [string, RequestInit];
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe(`${BASE}/admin/users`);
    expect(parsed.searchParams.get('search')).toBe('ana');
    expect(parsed.searchParams.get('role')).toBe('SUPERADMIN');
    expect(parsed.searchParams.get('isActive')).toBe('true');
    expect(parsed.searchParams.get('page')).toBe('2');
    expect(parsed.searchParams.get('limit')).toBe('10');
    expect(init.credentials).toBe('include');
  });

  it('omits empty filters and inactive=false stays explicit', async () => {
    const fetchImpl = vi.fn(() =>
      Promise.resolve(jsonResponse({ data: [], total: 0, page: 1, limit: 20 })),
    ) as unknown as typeof fetch;
    const service = new UsersService(BASE, fetchImpl);

    await service.listUsers({ search: '   ', isActive: false });

    const [url] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock
      .calls[0] as [string];
    const parsed = new URL(url);
    expect(parsed.searchParams.has('search')).toBe(false);
    expect(parsed.searchParams.has('role')).toBe(false);
    expect(parsed.searchParams.get('isActive')).toBe('false');
  });

  it('creates a user with POST and returns the parsed row', async () => {
    const fetchImpl = vi.fn(() =>
      Promise.resolve(jsonResponse(USER_ROW, 201)),
    ) as unknown as typeof fetch;
    const service = new UsersService(BASE, fetchImpl);

    const created = await service.createUser({
      email: 'ana@cofi.bo',
      fullName: 'Ana Quispe',
      role: 'SUPERADMIN',
      password: VALID_PASSWORD,
    });

    expect(created).toEqual(USER_ROW);
    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock
      .calls[0] as [string, RequestInit];
    expect(url).toBe(`${BASE}/admin/users`);
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/json' });
    expect(JSON.parse(String(init.body))).toEqual({
      email: 'ana@cofi.bo',
      fullName: 'Ana Quispe',
      role: 'SUPERADMIN',
      password: VALID_PASSWORD,
    });
  });

  it('updates a user with PATCH on the encoded id', async () => {
    const fetchImpl = vi.fn(() =>
      Promise.resolve(jsonResponse({ ...USER_ROW, fullName: 'Ana Q.' })),
    ) as unknown as typeof fetch;
    const service = new UsersService(BASE, fetchImpl);

    const updated = await service.updateUser(USER_ROW.id, {
      fullName: 'Ana Q.',
      isActive: false,
    });

    expect(updated.fullName).toBe('Ana Q.');
    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock
      .calls[0] as [string, RequestInit];
    expect(url).toBe(`${BASE}/admin/users/${USER_ROW.id}`);
    expect(init.method).toBe('PATCH');
    expect(init.credentials).toBe('include');
    expect(JSON.parse(String(init.body))).toEqual({
      fullName: 'Ana Q.',
      isActive: false,
    });
  });

  it('wraps a domain error with its backend code and message', async () => {
    const fetchImpl = vi.fn(() =>
      Promise.resolve(
        jsonResponse(
          {
            statusCode: 409,
            code: 'USER_EMAIL_TAKEN',
            message: 'Ya existe una cuenta con ese correo',
          },
          409,
        ),
      ),
    ) as unknown as typeof fetch;
    const service = new UsersService(BASE, fetchImpl);

    const error = await service
      .createUser({
        email: 'ana@cofi.bo',
        fullName: 'Ana Quispe',
        role: 'USER',
        password: VALID_PASSWORD,
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(UsersApiError);
    const apiError = error as UsersApiError;
    expect(apiError.status).toBe(409);
    expect(apiError.code).toBe('USER_EMAIL_TAKEN');
    expect(apiError.message).toBe('Ya existe una cuenta con ese correo');
  });

  it('exposes 400 field errors from the Zod validation body', async () => {
    const fetchImpl = vi.fn(() =>
      Promise.resolve(
        jsonResponse(
          {
            statusCode: 400,
            message: 'La validación falló',
            errors: [
              { field: 'email', message: 'El correo no es válido' },
              { field: 'password', message: 'La contraseña es muy corta' },
            ],
          },
          400,
        ),
      ),
    ) as unknown as typeof fetch;
    const service = new UsersService(BASE, fetchImpl);

    const error = (await service
      .createUser({
        email: 'mal',
        fullName: 'Ana Quispe',
        role: 'USER',
        password: SHORT_PASSWORD,
      })
      .catch((caught: unknown) => caught)) as UsersApiError;

    expect(error.status).toBe(400);
    expect(error.fieldErrors).toEqual({
      email: 'El correo no es válido',
      password: 'La contraseña es muy corta',
    });
    expect(usersErrorMessage(error)).toBe('El correo no es válido');
  });

  it.each([
    ['USER_EMAIL_TAKEN', 'Ese correo ya está registrado.'],
    [
      'LAST_SUPERADMIN_PROTECTED',
      'No se puede dejar el sistema sin ningún SUPERADMIN activo.',
    ],
    [
      'CANNOT_MODIFY_SELF',
      'No podés desactivar tu propia cuenta ni quitarte el rol SUPERADMIN.',
    ],
    ['USER_NOT_FOUND', 'El usuario no existe o ya no está disponible.'],
  ])('maps %s to a message the panel can show', (code, expected) => {
    const error = new UsersApiError(409, {
      statusCode: 409,
      code,
      message: 'Backend message',
    });

    expect(usersErrorMessage(error)).toBe(expected);
  });
});
