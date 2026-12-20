import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { CoffeeShopMenuSection } from './CoffeeShopMenuSection';
import { MenuItemFormModal } from './MenuItemFormModal';
import { ArchiveMenuItemModal } from './ArchiveMenuItemModal';

const CATEGORIES = [
  { id: 'cat-1', name: 'Clásicos', slug: 'clasicos' },
  { id: 'cat-2', name: 'Fríos', slug: 'frios' },
];

const ESPRESSO = {
  id: 'mi-1',
  name: 'Espresso',
  description: 'Doble shot',
  price: '15.5',
  categoryId: 'cat-1',
  categoryName: 'Clásicos',
  isAvailable: true,
  isFeatured: true,
  sortOrder: 1,
  archivedAt: null,
};

const ICED_TEA = {
  id: 'mi-2',
  name: 'Té helado',
  description: null,
  price: 12,
  categoryId: 'cat-2',
  categoryName: 'Fríos',
  isAvailable: false,
  isFeatured: false,
  sortOrder: 2,
  archivedAt: null,
};

const ARCHIVED_LATTE = {
  ...ESPRESSO,
  id: 'mi-3',
  name: 'Latte archivado',
  archivedAt: '2026-03-01T10:00:00.000Z',
};

const noop = () => undefined;

function renderSection(
  overrides: Partial<
    React.ComponentProps<typeof CoffeeShopMenuSection>
  > = {},
) {
  return ReactDOMServer.renderToString(
    React.createElement(CoffeeShopMenuSection, {
      menu: [ESPRESSO, ICED_TEA],
      categories: CATEGORIES,
      onCreate: vi.fn(async () => undefined),
      onUpdate: vi.fn(async () => undefined),
      onArchive: vi.fn(async () => undefined),
      ...overrides,
    }),
  );
}

describe('CoffeeShopMenuSection', () => {
  it('lists menu items with category, price and availability chips', () => {
    const html = renderSection().replace(/<!-- -->/g, '');

    expect(html).toContain('Espresso');
    expect(html).toContain('Clásicos');
    expect(html).toContain('Bs 15.50');
    expect(html).toContain('Disponible');
    expect(html).toContain('Destacado');
    expect(html).toContain('Té helado');
    expect(html).toContain('Bs 12.00');
    expect(html).toContain('Agotado');
  });

  it('offers edit and archive actions per active item', () => {
    const html = renderSection();

    expect(html).toContain('Nuevo ítem');
    expect(html).toContain('aria-label="Editar Espresso"');
    expect(html).toContain('aria-label="Archivar Espresso"');
    expect(html).toContain('aria-label="Editar Té helado"');
    expect(html).not.toContain('role="dialog"');
  });

  it('marks archived items and does not offer actions on them', () => {
    const html = renderSection({ menu: [ARCHIVED_LATTE] });

    expect(html).toContain('Latte archivado');
    expect(html).toContain('Archivado');
    expect(html).not.toContain('aria-label="Archivar Latte archivado"');
    expect(html).not.toContain('aria-label="Editar Latte archivado"');
  });

  it('renders an in-frame empty state with the create action', () => {
    const html = renderSection({ menu: [] });

    expect(html).toContain('Sin ítems en el menú');
    expect(html).toContain('Nuevo ítem');
  });
});

describe('MenuItemFormModal', () => {
  function renderModal(
    overrides: Partial<
      React.ComponentProps<typeof MenuItemFormModal>
    > = {},
  ) {
    return ReactDOMServer.renderToString(
      React.createElement(MenuItemFormModal, {
        isOpen: true,
        item: null,
        categories: CATEGORIES,
        onClose: vi.fn(),
        onCreate: vi.fn(async () => undefined),
        onUpdate: vi.fn(async () => undefined),
        ...overrides,
      }),
    );
  }

  it('renders nothing while closed', () => {
    expect(renderModal({ isOpen: false })).toBe('');
  });

  it('renders the create form with the global categories', () => {
    const html = renderModal();

    expect(html).toContain('role="dialog"');
    expect(html).toContain('Nuevo ítem');
    expect(html).toContain('Categoría');
    expect(html).toContain('Nombre');
    expect(html).toContain('Descripción');
    expect(html).toContain('Precio');
    expect(html).toContain('Orden');
    expect(html).toContain('Clásicos');
    expect(html).toContain('Fríos');
    expect(html).toContain('Cancelar');
    expect(html).toContain('Crear ítem');
  });

  it('renders the edit form prefilled with the item', () => {
    const html = renderModal({ item: ESPRESSO });

    expect(html).toContain('Editar ítem');
    expect(html).toContain('value="Espresso"');
    expect(html).toContain('value="15.5"');
    expect(html).toContain('Guardar cambios');
  });
});

describe('ArchiveMenuItemModal', () => {
  function renderArchive(
    overrides: Partial<
      React.ComponentProps<typeof ArchiveMenuItemModal>
    > = {},
  ) {
    return ReactDOMServer.renderToString(
      React.createElement(ArchiveMenuItemModal, {
        isOpen: true,
        item: ESPRESSO,
        onClose: noop,
        onConfirm: vi.fn(async () => undefined),
        ...overrides,
      }),
    );
  }

  it('renders nothing while closed or without a target', () => {
    expect(renderArchive({ isOpen: false })).toBe('');
    expect(renderArchive({ item: null })).toBe('');
  });

  it('is a labelled destructive confirmation that says the item is kept', () => {
    const html = renderArchive();

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('Confirmá la baja');
    expect(html).toContain('Archivar ítem');
    expect(html).toContain('Espresso');
    expect(html).toContain('no se borra');
    expect(html).toContain('Cancelar');
    expect(html).toContain('>Archivar<');
    expect(html).toContain('bg-terracotta');
  });
});
