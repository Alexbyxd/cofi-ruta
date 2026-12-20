import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { CoffeeShopStaffSection } from './CoffeeShopStaffSection';
import { RemoveStaffModal } from './RemoveStaffModal';

const OWNER = {
  id: 'ms-1',
  userId: 'u-1',
  coffeeShopId: 'cs-1',
  role: 'OWNER' as const,
  createdAt: '2026-01-15T12:30:00.000Z',
  updatedAt: '2026-01-15T12:30:00.000Z',
  user: {
    id: 'u-1',
    email: 'ana@cofi.bo',
    fullName: 'Ana Quispe',
    avatarUrl: null,
  },
};

const MANAGER = {
  id: 'ms-2',
  userId: 'u-2',
  coffeeShopId: 'cs-1',
  role: 'MANAGER' as const,
  createdAt: '2026-02-01T09:00:00.000Z',
  updatedAt: '2026-02-01T09:00:00.000Z',
  user: {
    id: 'u-2',
    email: 'luis@cofi.bo',
    fullName: 'Luis Mamani',
    avatarUrl: null,
  },
};

const STAFF = {
  id: 'ms-3',
  userId: 'u-3',
  coffeeShopId: 'cs-1',
  role: 'STAFF' as const,
  createdAt: '2026-02-05T09:00:00.000Z',
  updatedAt: '2026-02-05T09:00:00.000Z',
  user: {
    id: 'u-3',
    email: 'rosa@cofi.bo',
    fullName: 'Rosa Flores',
    avatarUrl: null,
  },
};

const noop = () => undefined;

function renderSection(
  overrides: Partial<
    React.ComponentProps<typeof CoffeeShopStaffSection>
  > = {},
) {
  return ReactDOMServer.renderToString(
    React.createElement(CoffeeShopStaffSection, {
      staff: [OWNER, MANAGER, STAFF],
      isLoading: false,
      error: null,
      onRetry: noop,
      onAdd: vi.fn(async () => undefined),
      onChangeRole: vi.fn(async () => undefined),
      onRemove: vi.fn(async () => undefined),
      ...overrides,
    }),
  );
}

describe('CoffeeShopStaffSection', () => {
  it('lists the staff with names, emails and their role', () => {
    const html = renderSection();

    expect(html).toContain('Ana Quispe');
    expect(html).toContain('ana@cofi.bo');
    expect(html).toContain('OWNER');
    expect(html).toContain('Luis Mamani');
    expect(html).toContain('luis@cofi.bo');
    expect(html).toContain('MANAGER');
    expect(html).toContain('Rosa Flores');
    expect(html).toContain('STAFF');
  });

  it('offers an add form by email with MANAGER or STAFF only', () => {
    const html = renderSection();

    expect(html).toContain('Correo del usuario');
    expect(html).toContain('Agregar al staff');
    expect(html).toContain('<option value="MANAGER"');
    expect(html).toContain('<option value="STAFF"');
    expect(html).not.toContain('<option value="OWNER"');
  });

  it('changes role only for assignable members and never for the OWNER', () => {
    const html = renderSection();

    expect(html).toContain('aria-label="Rol de Luis Mamani"');
    expect(html).toContain('aria-label="Rol de Rosa Flores"');
    expect(html).not.toContain('aria-label="Rol de Ana Quispe"');
  });

  it('offers removing every member', () => {
    const html = renderSection();

    expect(html).toContain('aria-label="Quitar a Ana Quispe"');
    expect(html).toContain('aria-label="Quitar a Luis Mamani"');
    expect(html).toContain('aria-label="Quitar a Rosa Flores"');
    expect(html).not.toContain('role="dialog"');
  });

  it('keeps the frame with skeleton rows while loading', () => {
    const html = renderSection({ staff: [], isLoading: true });

    expect(html).toContain('Cargando staff');
    expect(html).toContain('data-skeleton-row');
    expect(html).not.toContain('Ana Quispe');
  });

  it('renders an in-frame empty state', () => {
    const html = renderSection({ staff: [] });

    expect(html).toContain('Sin staff asignado');
  });

  it('renders an in-frame error state with retry', () => {
    const html = renderSection({
      staff: [],
      error: 'No se pudo cargar el staff',
    });

    expect(html).toContain('No se pudo cargar el staff');
    expect(html).toContain('Reintentar');
  });
});

describe('RemoveStaffModal', () => {
  function renderRemove(
    overrides: Partial<React.ComponentProps<typeof RemoveStaffModal>> = {},
  ) {
    return ReactDOMServer.renderToString(
      React.createElement(RemoveStaffModal, {
        isOpen: true,
        member: MANAGER,
        onClose: noop,
        onConfirm: vi.fn(async () => undefined),
        ...overrides,
      }),
    );
  }

  it('renders nothing while closed or without a member', () => {
    expect(renderRemove({ isOpen: false })).toBe('');
    expect(renderRemove({ member: null })).toBe('');
  });

  it('is a labelled confirmation that keeps the account', () => {
    const html = renderRemove();

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('Quitar del staff');
    expect(html).toContain('Luis Mamani');
    expect(html).toContain('luis@cofi.bo');
    expect(html).toContain('la cuenta no se borra');
    expect(html).toContain('Cancelar');
    expect(html).toContain('>Quitar<');
    expect(html).toContain('bg-terracotta');
  });
});
