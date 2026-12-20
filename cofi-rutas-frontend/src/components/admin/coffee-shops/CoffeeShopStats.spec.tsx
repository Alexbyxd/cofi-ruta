import { describe, expect, it } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { CoffeeShopStats } from './CoffeeShopStats';

const COUNTS = { total: 22, active: 18, draft: 2, suspended: 2 };

function render(counts = COUNTS) {
  return ReactDOMServer.renderToString(
    React.createElement(CoffeeShopStats, { counts }),
  );
}

describe('CoffeeShopStats', () => {
  it('renders Cafeterías and Activas from the API counts', () => {
    const html = render();

    expect(html).toContain('Cafeterías');
    expect(html).toContain('Activas');
    expect(html).toMatch(/>22</);
    expect(html).toContain('18 activas');
    expect(html).toContain('2 borrador');
    expect(html).toContain('2 suspendidas');
    expect(html).toContain('82 % del total');
    expect(html).toContain('bg-crema-gold');
    expect(html).toContain('bg-leaf-green');
  });

  it('segments the bar with the visible breakdown', () => {
    const html = render();

    expect(html).toContain('role="img"');
    expect(html).toContain('18 activas, 2 en borrador, 2 suspendidas');
    expect(html).toContain('width:81.81');
  });

  it('does not invent staff or menu stat cards without API totals', () => {
    const html = render();

    expect(html).not.toContain('Membresías de staff');
    expect(html).not.toContain('Ítems de menú');
  });

  it('shows 0 % when there are no coffee shops', () => {
    const html = render({ total: 0, active: 0, draft: 0, suspended: 0 });

    expect(html).toContain('0 % del total');
  });
});
