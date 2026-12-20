import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { CoffeeShopDetailModal } from './CoffeeShopDetailModal';

const SHOP = {
  id: 'cs-1',
  name: 'Café Central',
  slug: 'cafe-central',
  address: 'Calle Bolívar 123',
  neighborhood: 'Centro',
  status: 'ACTIVE' as const,
  latitude: '-17.966667',
  longitude: '-67.116667',
  staffCount: 3,
  createdAt: '2026-01-15T12:30:00.000Z',
  menuCount: 18,
};

const DETAIL = {
  ...SHOP,
  description: 'Café de especialidad',
  phone: '+591 71234567',
  whatsapp: null,
  instagram: null,
  openingHours: [],
  menu: [
    {
      id: 'mi-1',
      name: 'Espresso',
      description: null,
      price: '15.50',
      categoryId: 'cat-1',
      categoryName: 'Clásicos',
      isAvailable: true,
      isFeatured: false,
      sortOrder: 1,
      archivedAt: null,
    },
    {
      id: 'mi-2',
      name: 'Latte',
      description: null,
      price: '20.00',
      categoryId: 'cat-1',
      categoryName: 'Clásicos',
      isAvailable: true,
      isFeatured: false,
      sortOrder: 2,
      archivedAt: null,
    },
  ],
};

function render(
  overrides: Partial<
    React.ComponentProps<typeof CoffeeShopDetailModal>
  > = {},
) {
  return ReactDOMServer.renderToString(
    React.createElement(CoffeeShopDetailModal, {
      isOpen: true,
      coffeeShop: SHOP,
      detail: DETAIL,
      isLoading: false,
      error: null,
      canSuspend: true,
      onClose: vi.fn(),
      onEdit: vi.fn(),
      onSuspend: vi.fn(),
      ...overrides,
    }),
  );
}

describe('CoffeeShopDetailModal', () => {
  it('renders nothing while closed or without a target', () => {
    expect(render({ isOpen: false })).toBe('');
    expect(render({ coffeeShop: null })).toBe('');
  });

  it('is an accessible modal dialog labelled by the coffee shop name', () => {
    const html = render();

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="coffee-shop-detail-title"');
    expect(html).toContain('Café Central');
  });

  it('lists the full coffee shop record', () => {
    const html = render();

    expect(html).toContain('Slug');
    expect(html).toContain('/cafe-central');
    expect(html).toContain('Estado');
    expect(html).toContain('Activa');
    expect(html).toContain('Barrio');
    expect(html).toContain('Centro');
    expect(html).toContain('Dirección');
    expect(html).toContain('Calle Bolívar 123');
    expect(html).toContain('Teléfono');
    expect(html).toContain('+591 71234567');
    expect(html).toContain('Staff');
    expect(html).toContain('3 personas');
    expect(html).toContain('Latitud');
    expect(html).toContain('-17.966667');
    expect(html).toContain('Longitud');
    expect(html).toContain('-67.116667');
    expect(html).toContain('Ítems de menú');
    expect(html).toMatch(/>2</);
  });

  it('offers Cerrar, Editar and Suspender for a SUPERADMIN', () => {
    const html = render();

    expect(html).toContain('Cerrar');
    expect(html).toContain('Editar');
    expect(html).toContain('Suspender');
    expect(html).toContain('bg-terracotta');
  });

  it('hides Suspender when the role cannot suspend or the shop is suspended', () => {
    const ownerHtml = render({ canSuspend: false });
    expect(ownerHtml).not.toContain('Suspender');
    expect(ownerHtml).toContain('Editar');

    const suspendedHtml = render({
      coffeeShop: { ...SHOP, status: 'SUSPENDED' },
      detail: { ...DETAIL, status: 'SUSPENDED' },
    });
    expect(suspendedHtml).not.toContain('Suspender');
  });

  it('shows a loading status while the detail is being fetched', () => {
    const html = render({ detail: null, isLoading: true });

    expect(html).toContain('Cargando ficha de la cafetería');
  });
});
