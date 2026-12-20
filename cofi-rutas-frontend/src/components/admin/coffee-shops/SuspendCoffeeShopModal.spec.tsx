import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { SuspendCoffeeShopModal } from './SuspendCoffeeShopModal';

const TARGET = {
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
};

function render(
  overrides: Partial<React.ComponentProps<typeof SuspendCoffeeShopModal>> = {},
) {
  return ReactDOMServer.renderToString(
    React.createElement(SuspendCoffeeShopModal, {
      isOpen: true,
      coffeeShop: TARGET,
      onClose: vi.fn(),
      onConfirm: vi.fn(async () => undefined),
      ...overrides,
    }),
  );
}

describe('SuspendCoffeeShopModal', () => {
  it('renders nothing while closed', () => {
    expect(render({ isOpen: false })).toBe('');
  });

  it('does not open without a target', () => {
    expect(render({ coffeeShop: null })).toBe('');
  });

  it('is a labelled destructive confirmation modal', () => {
    const html = render();
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('Confirmá la baja');
    expect(html).toContain('Suspender cafetería');
  });

  it('names the target and says the coffee shop is not deleted', () => {
    const html = render();
    expect(html).toContain('Café Central');
    expect(html).toContain('no se borra');
  });

  it('uses the accent confirm style, never the primary gold one', () => {
    const html = render();
    expect(html).toContain('Cancelar');
    expect(html).toContain('>Suspender<');
    expect(html).toContain('bg-terracotta');
    expect(html).not.toContain('bg-crema-gold');
  });
});
