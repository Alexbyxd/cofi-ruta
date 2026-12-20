import { describe, expect, it } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { CoffeeShopStats } from './CoffeeShopStats';

const COUNTS = {
  total: 22,
  active: 18,
  draft: 2,
  suspended: 2,
  staff: 4,
  menuItems: 154,
};

function render(counts = COUNTS) {
  return ReactDOMServer.renderToString(
    React.createElement(CoffeeShopStats, { counts }),
  );
}

describe('CoffeeShopStats', () => {
  it('renders all four stat cards from the API counts in order', () => {
    const html = render();

    expect(html).toContain('Cafeterías');
    expect(html).toContain('Activas');
    expect(html).toContain('Membresías de staff');
    expect(html).toContain('Ítems de menú');
    expect(html.indexOf('Cafeterías')).toBeLessThan(
      html.indexOf('Activas'),
    );
    expect(html.indexOf('Activas')).toBeLessThan(
      html.indexOf('Membresías de staff'),
    );
    expect(html.indexOf('Membresías de staff')).toBeLessThan(
      html.indexOf('Ítems de menú'),
    );
    expect(html).toMatch(/>22</);
    expect(html).toMatch(/>18</);
    expect(html).toMatch(/>4</);
    expect(html).toMatch(/>154</);
    expect(html).toContain('18 activas');
    expect(html).toContain('2 borrador');
    expect(html).toContain('2 suspendidas');
    expect(html).toContain('82 % del total');
    expect(html).toContain('7 por cafetería en promedio');
    expect(html).toContain('bg-crema-gold');
    expect(html).toContain('bg-leaf-green');
    expect(html).toContain('bg-terracotta');
    expect(html).toContain('bg-frappe-toffee');
  });

  it('segments the bar with the visible breakdown', () => {
    const html = render();

    expect(html).toContain('role="img"');
    expect(html).toContain('18 activas, 2 en borrador, 2 suspendidas');
    expect(html).toContain('width:81.81');
  });

  it('shows a neutral staff meta without inventing a distribution', () => {
    const html = render();

    expect(html).toContain('OWNER · MANAGER · STAFF');
    expect(html).not.toContain('en 22 cafeterías');
  });

  it('rounds the menu average per coffee shop', () => {
    const html = render({
      ...COUNTS,
      total: 4,
      active: 4,
      draft: 0,
      suspended: 0,
      menuItems: 10,
    });

    expect(html).toContain('3 por cafetería en promedio');
  });

  it('shows 0 % and avoids a division by zero when there are no coffee shops', () => {
    const html = render({
      total: 0,
      active: 0,
      draft: 0,
      suspended: 0,
      staff: 0,
      menuItems: 0,
    });

    expect(html).toContain('0 % del total');
    expect(html).toContain('sin cafeterías registradas');
    expect(html).not.toContain('NaN');
  });
});
