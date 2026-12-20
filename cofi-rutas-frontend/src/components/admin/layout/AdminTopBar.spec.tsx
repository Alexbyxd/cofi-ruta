import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { AdminTopBarNav } from './AdminTopBar';

const USER = {
  name: 'Alex Baltazar',
  email: 'alex@cofi.bo',
  role: 'SUPERADMIN',
};

function render(pathname: string) {
  return ReactDOMServer.renderToString(
    React.createElement(AdminTopBarNav, {
      pathname,
      user: USER,
      onSignOut: vi.fn(),
    }),
  );
}

describe('AdminTopBar', () => {
  it('renders brand, Panel tag, nav landmark and the five sections', () => {
    const html = render('/admin');

    expect(html).toContain('CofiRutas');
    expect(html).toContain('Panel');
    expect(html).toContain('aria-label="Secciones"');
    expect(html).toContain('href="/admin"');
    expect(html).toContain('href="/admin/users"');
    expect(html).toContain('href="/admin/coffee-shops"');
    expect(html).toContain('Resumen');
    expect(html).toContain('Usuarios');
    expect(html).toContain('Cafeterías');
    expect(html).toContain('Reseñas');
    expect(html).toContain('Menú');
    expect(html).toContain('overflow-x-auto');
  });

  it('renders Reseñas and Menú as disabled items, never as fake links', () => {
    const html = render('/admin');

    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toContain('href="#"');
    expect(html).not.toContain('href="/admin/reviews"');
    expect(html).not.toContain('href="/admin/menu"');
    expect(html).toMatch(new RegExp('aria-disabled="true"[\\s\\S]*Reseñas'));
    expect(html).toMatch(new RegExp('aria-disabled="true"[\\s\\S]*Menú'));
  });

  it('marks Resumen as the active page only on /admin', () => {
    const html = render('/admin');

    expect(html.match(/aria-current="page"/g) ?? []).toHaveLength(1);
    expect(html).toMatch(new RegExp('aria-current="page"[^>]*href="/admin"'));
    expect(html).not.toMatch(
      new RegExp('aria-current="page"[^>]*href="/admin/coffee-shops"'),
    );
  });

  it('marks Usuarios active on /admin/users', () => {
    const html = render('/admin/users');

    expect(html.match(/aria-current="page"/g) ?? []).toHaveLength(1);
    expect(html).toMatch(new RegExp('aria-current="page"[^>]*href="/admin/users"'));
  });

  it('keeps Cafeterías active on the detail route /admin/coffee-shops/[id]', () => {
    const html = render('/admin/coffee-shops/cs-1');

    expect(html.match(/aria-current="page"/g) ?? []).toHaveLength(1);
    expect(html).toMatch(
      new RegExp('aria-current="page"[^>]*href="/admin/coffee-shops"'),
    );
  });

  it('shows the signed-in user initials and a sign-out control', () => {
    const html = render('/admin');

    expect(html).toContain('AB');
    expect(html).toContain('aria-label="Cerrar sesión"');
    expect(html).not.toContain('Notificaciones');
    expect(html).not.toContain('Buscar cafetería o usuario');
  });
});
