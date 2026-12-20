import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { CoffeeShopFormModal } from './CoffeeShopFormModal';

function render(
  overrides: Partial<React.ComponentProps<typeof CoffeeShopFormModal>> = {},
) {
  return ReactDOMServer.renderToString(
    React.createElement(CoffeeShopFormModal, {
      isOpen: true,
      onClose: vi.fn(),
      onCreate: vi.fn(async () => undefined),
      ...overrides,
    }),
  );
}

describe('CoffeeShopFormModal', () => {
  it('renders nothing while closed', () => {
    expect(render({ isOpen: false })).toBe('');
  });

  it('is a labelled modal dialog, not a browser prompt', () => {
    const html = render();
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('Nueva cafetería');
  });

  it('renders the base fields of a coffee shop', () => {
    const html = render();
    expect(html).toContain('Nombre');
    expect(html).toContain('Slug');
    expect(html).toContain('Dirección');
    expect(html).toContain('Barrio');
    expect(html).toContain('Latitud');
    expect(html).toContain('Longitud');
    expect(html).toContain('Teléfono');
    expect(html).toContain('WhatsApp');
    expect(html).toContain('Instagram');
    expect(html).toContain('Descripción');
  });

  it('offers a secondary cancel and a primary create action', () => {
    const html = render();
    expect(html).toContain('Cancelar');
    expect(html).toContain('Crear cafetería');
    expect(html).toContain('bg-crema-gold');
  });
});
