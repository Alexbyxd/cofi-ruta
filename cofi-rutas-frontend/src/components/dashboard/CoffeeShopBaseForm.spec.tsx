import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { CoffeeShopBaseForm } from './CoffeeShopBaseForm';
import { CoffeeShopOpeningHoursSection } from './CoffeeShopOpeningHoursSection';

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
  description: 'Café de especialidad',
  phone: '+591 71234567',
  whatsapp: null,
  instagram: 'cafecentral',
  openingHours: [{ dayOfWeek: 1, open: '08:00', close: '20:00' }],
  menu: [],
};

describe('CoffeeShopBaseForm', () => {
  it('prefills the base data of the coffee shop', () => {
    const html = ReactDOMServer.renderToString(
      React.createElement(CoffeeShopBaseForm, {
        shop: SHOP,
        onSave: vi.fn(async () => undefined),
      }),
    );

    expect(html).toContain('value="Café Central"');
    expect(html).toContain('value="cafe-central"');
    expect(html).toContain('value="Calle Bolívar 123"');
    expect(html).toContain('value="Centro"');
    expect(html).toContain('value="-17.966667"');
    expect(html).toContain('value="-67.116667"');
    expect(html).toContain('value="+591 71234567"');
    expect(html).toContain('Café de especialidad');
  });

  it('renders the base labels and the save action', () => {
    const html = ReactDOMServer.renderToString(
      React.createElement(CoffeeShopBaseForm, {
        shop: SHOP,
        onSave: vi.fn(async () => undefined),
      }),
    );

    expect(html).toContain('Nombre');
    expect(html).toContain('Slug');
    expect(html).toContain('Dirección');
    expect(html).toContain('Barrio');
    expect(html).toContain('Latitud');
    expect(html).toContain('Longitud');
    expect(html).toContain('Guardar cambios');
  });

  it('does not offer the status field: the estado changes only through the SUPERADMIN suspend flow', () => {
    const html = ReactDOMServer.renderToString(
      React.createElement(CoffeeShopBaseForm, {
        shop: SHOP,
        onSave: vi.fn(async () => undefined),
      }),
    );

    expect(html).not.toContain('coffee-shop-base-status');
    expect(html).not.toContain('name="status"');
  });
});

describe('CoffeeShopOpeningHoursSection', () => {
  it('renders the seven ISO day rows with the saved hours prefilled', () => {
    const html = ReactDOMServer.renderToString(
      React.createElement(CoffeeShopOpeningHoursSection, {
        openingHours: [{ dayOfWeek: 1, open: '08:00', close: '20:00' }],
        onSave: vi.fn(async () => undefined),
      }),
    );

    for (const day of [
      'Lunes',
      'Martes',
      'Miércoles',
      'Jueves',
      'Viernes',
      'Sábado',
      'Domingo',
    ]) {
      expect(html).toContain(day);
    }

    expect(html).toContain('aria-label="Apertura Lunes"');
    expect(html).toContain('aria-label="Cierre Lunes"');
    expect(html).toContain('aria-label="Apertura Domingo"');
    expect(html).toContain('type="time"');
    expect(html).toContain('value="08:00"');
    expect(html).toContain('value="20:00"');
  });

  it('leaves days without saved hours empty and offers the set save action', () => {
    const html = ReactDOMServer.renderToString(
      React.createElement(CoffeeShopOpeningHoursSection, {
        openingHours: [{ dayOfWeek: 1, open: '08:00', close: '20:00' }],
        onSave: vi.fn(async () => undefined),
      }),
    );

    expect(html).toMatch(/aria-label="Apertura Martes"[^>]*value=""/);
    expect(html).toContain('Guardar horarios');
  });
});
