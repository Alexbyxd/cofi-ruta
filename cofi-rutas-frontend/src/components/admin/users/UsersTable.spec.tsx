import { describe, expect, it } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { UsersTable } from './UsersTable';

const noop = () => undefined;

const ACTIVE_SUPERADMIN = {
  id: 'u-1',
  email: 'ana@cofi.bo',
  fullName: 'Ana Quispe',
  role: 'SUPERADMIN' as const,
  isActive: true,
  createdAt: '2026-01-15T12:30:00.000Z',
};

const INACTIVE_USER = {
  id: 'u-2',
  email: 'luis@cofi.bo',
  fullName: 'Luis Mamani',
  role: 'USER' as const,
  isActive: false,
  createdAt: '2026-02-20T08:00:00.000Z',
};

function render(overrides: Partial<React.ComponentProps<typeof UsersTable>> = {}) {
  return ReactDOMServer.renderToString(
    React.createElement(UsersTable, {
      users: [ACTIVE_SUPERADMIN, INACTIVE_USER],
      isLoading: false,
      error: null,
      onRetry: noop,
      onCreate: noop,
      onEdit: noop,
      onDeactivate: noop,
      onEmptyAction: noop,
      emptyActionLabel: 'Crear usuario',
      ...overrides,
    }),
  );
}

describe('UsersTable', () => {
  it('renders the users with role and state chips and row actions', () => {
    const html = render();

    expect(html).toContain('Ana Quispe');
    expect(html).toContain('ana@cofi.bo');
    expect(html).toContain('SUPERADMIN');
    expect(html).toContain('Luis Mamani');
    expect(html).toContain('luis@cofi.bo');
    expect(html).toContain('Activo');
    expect(html).toContain('Inactivo');
    expect(html).toContain('Editar a Ana Quispe');
    expect(html).toContain('Desactivar a Luis Mamani');
    expect(html).toContain('brutal-border');
  });

  it('keeps the table frame with skeleton rows while loading', () => {
    const html = render({ users: [], isLoading: true });

    expect(html).toContain('Cargando usuarios');
    expect(html).toContain('data-skeleton-row');
    expect(html).not.toContain('Ana Quispe');
  });

  it('renders an in-frame empty state with a secondary action', () => {
    const html = render({ users: [] });

    expect(html).toContain('Sin usuarios');
    expect(html).toContain('Crear usuario');
  });

  it('renders an in-frame error state with a retry button', () => {
    const html = render({ users: [], error: 'No se pudo cargar la lista' });

    expect(html).toContain('No se pudo cargar la lista');
    expect(html).toContain('Reintentar');
  });
});
