import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { CoffeeShopStatusFilterChips } from './CoffeeShopStatusFilterChips';
import { CoffeeShopsPagination } from './CoffeeShopsPagination';
import { CoffeeShopStatusChip } from './CoffeeShopStatusChip';

describe('CoffeeShopStatusFilterChips', () => {
  it('offers Todas / Activas / Borrador / Suspendidas chips with icons and highlights the active one', () => {
    const html = ReactDOMServer.renderToString(
      React.createElement(CoffeeShopStatusFilterChips, {
        status: 'DRAFT',
        onStatusChange: vi.fn(),
      }),
    );

    expect(html).toContain('Todas');
    expect(html).toContain('Activas');
    expect(html).toContain('Borrador');
    expect(html).toContain('Suspendidas');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('bg-crema-gold');
    expect((html.match(/<svg/g) ?? []).length).toBeGreaterThanOrEqual(4);
  });

  it('marks only the Todas chip as active when no status filter is set', () => {
    const html = ReactDOMServer.renderToString(
      React.createElement(CoffeeShopStatusFilterChips, {
        status: null,
        onStatusChange: vi.fn(),
      }),
    );

    expect(html.match(/aria-pressed="true"/g) ?? []).toHaveLength(1);
    const active = html.match(
      /<button[^>]*aria-pressed="true"[^>]*>[\s\S]*?<\/button>/,
    )?.[0];
    expect(active).toContain('Todas');
    expect(active).toContain('bg-crema-gold');
  });
});

describe('CoffeeShopStatusChip', () => {
  it('labels DRAFT, ACTIVE and SUSPENDED in Spanish', () => {
    const draft = ReactDOMServer.renderToString(
      React.createElement(CoffeeShopStatusChip, { status: 'DRAFT' }),
    );
    const active = ReactDOMServer.renderToString(
      React.createElement(CoffeeShopStatusChip, { status: 'ACTIVE' }),
    );
    const suspended = ReactDOMServer.renderToString(
      React.createElement(CoffeeShopStatusChip, { status: 'SUSPENDED' }),
    );

    expect(draft).toContain('Borrador');
    expect(active).toContain('Activa');
    expect(active).toContain('bg-leaf-green');
    expect(active).toContain('<svg');
    expect(suspended).toContain('Suspendida');
  });
});

describe('CoffeeShopsPagination', () => {
  it('prints the count as 1–20 de 43 and disables prev on the first page', () => {
    const html = ReactDOMServer.renderToString(
      React.createElement(CoffeeShopsPagination, {
        page: 1,
        limit: 20,
        total: 43,
        onPageChange: vi.fn(),
      }),
    );

    // React inserta comentarios entre nodos de texto en SSR: se limpian para
    // comparar el conteo como lo lee el operador.
    const text = html.replace(/<!-- -->/g, '');
    expect(text).toContain('1–20 de 43');
    expect(html).toContain('Página anterior');
    expect(html).toContain('Página siguiente');
    expect(html).toMatch(/aria-label="Página anterior" disabled=""/);
    expect(html).not.toMatch(/aria-label="Página siguiente" disabled=""/);
  });
});
