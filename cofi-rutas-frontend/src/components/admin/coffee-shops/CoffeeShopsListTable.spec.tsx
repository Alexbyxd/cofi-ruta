import { describe, expect, it } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { CoffeeShopsListTable } from './CoffeeShopsListTable';

const noop = () => undefined;

const ACTIVE_SHOP = {
  id: 'cs-1',
  name: 'Café Central',
  slug: 'cafe-central',
  address: 'Calle Bolívar 123',
  neighborhood: 'Centro',
  status: 'ACTIVE' as const,
  latitude: '-17.966667',
  longitude: '-67.116667',
  staffCount: 3,
  menuCount: 18,
  createdAt: '2026-01-15T12:30:00.000Z',
};

const SUSPENDED_SHOP = {
  id: 'cs-2',
  name: 'Café Norte',
  slug: 'cafe-norte',
  address: 'Av. Dehene 456',
  neighborhood: 'Norte',
  status: 'SUSPENDED' as const,
  latitude: '-17.95',
  longitude: '-67.12',
  staffCount: 0,
  createdAt: '2026-02-20T08:00:00.000Z',
};

function render(
  overrides: Partial<
    React.ComponentProps<typeof CoffeeShopsListTable>
  > = {},
) {
  return ReactDOMServer.renderToString(
    React.createElement(CoffeeShopsListTable, {
      coffeeShops: [ACTIVE_SHOP, SUSPENDED_SHOP],
      isLoading: false,
      error: null,
      onRetry: noop,
      onCreate: noop,
      onOpen: noop,
      onSuspend: noop,
      canSuspend: true,
      onEmptyAction: noop,
      emptyActionLabel: 'Nueva cafetería',
      ...overrides,
    }),
  );
}

describe('CoffeeShopsListTable', () => {
  it('renders name, address/neighborhood, status chip, staff count and actions', () => {
    const html = render();

    expect(html).toContain('Café Central');
    expect(html).toContain('/cafe-central');
    expect(html).toContain('Centro');
    expect(html).toContain('Activa');
    expect(html).toContain('Café Norte');
    expect(html).toContain('Suspendida');
    expect(html).toContain('Abrir ficha de Café Central');
    expect(html).toContain('Suspender Café Central');
    expect(html).toContain('18');
    expect(html).toContain('Barrio');
    expect(html).toContain('Menú');
    expect(html).toContain('brutal-border');
    expect(html).toContain('sm:hidden');
    expect(html.match(/Café Central/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
  });

  it('marks each row as clickable and keyboard reachable', () => {
    const html = render();
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('cursor-pointer');
    expect(html).toContain('Ver ficha de Café Central');
  });

  it('shows the staff count per coffee shop', () => {
    const html = render();
    expect(html).toContain('3');
    expect(html).toMatch(/3[^<]*/);
  });

  it('hides the suspend action when the role cannot suspend', () => {
    const html = render({ canSuspend: false });
    expect(html).not.toContain('Suspender Café Central');
    expect(html).toContain('Abrir ficha de Café Central');
  });

  it('never offers suspend for an already suspended coffee shop', () => {
    const html = render({ coffeeShops: [SUSPENDED_SHOP] });
    expect(html).not.toContain('Suspender Café Norte');
  });

  it('keeps the table frame with skeleton rows while loading', () => {
    const html = render({ coffeeShops: [], isLoading: true });

    expect(html).toContain('Cargando cafeterías');
    expect(html).toContain('data-skeleton-row');
    expect(html).not.toContain('Café Central');
  });

  it('renders an in-frame empty state with a secondary action', () => {
    const html = render({ coffeeShops: [] });

    expect(html).toContain('Sin cafeterías');
    expect(html).toContain('Nueva cafetería');
  });

  it('renders an in-frame error state with a retry button', () => {
    const html = render({ coffeeShops: [], error: 'No se pudo cargar la lista' });

    expect(html).toContain('No se pudo cargar la lista');
    expect(html).toContain('Reintentar');
  });
});
