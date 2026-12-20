import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { CoffeeShopFormModal } from './CoffeeShopFormModal';
import {
  CoffeeShopWizardFooter,
  CoffeeShopWizardHoursStep,
  CoffeeShopWizardMenuStep,
} from './CoffeeShopWizardSteps';
import { buildOpeningHoursDraft } from './CoffeeShopOpeningHoursSection';
import {
  INITIAL_WIZARD_PROGRESS,
  submitCoffeeShopWizard,
} from './coffee-shop-wizard-submission';
import type {
  CreateCoffeeShopPayload,
  CreateMenuItemPayload,
  OpeningHoursPayload,
} from '../../../types/coffee-shops';

const CREATED_SHOP = {
  id: 'cs-1',
  name: 'Café Central',
  slug: 'cafe-central',
  address: 'Calle Bolívar 123',
  neighborhood: 'Centro',
  status: 'ACTIVE' as const,
  latitude: '-17.966667',
  longitude: '-67.116667',
  staffCount: 0,
  createdAt: '2026-01-15T12:30:00.000Z',
  openingHours: [],
  menu: [],
};

function render(
  overrides: Partial<React.ComponentProps<typeof CoffeeShopFormModal>> = {},
) {
  return ReactDOMServer.renderToString(
    React.createElement(CoffeeShopFormModal, {
      isOpen: true,
      onClose: vi.fn(),
      onCreate: vi.fn(async () => CREATED_SHOP),
      ...overrides,
    }),
  );
}

const CATEGORIES = [
  { id: 'cat-1', name: 'Clásicos', slug: 'clasicos' },
  { id: 'cat-2', name: 'Fríos', slug: 'frios' },
];

const MENU_DRAFT: CreateMenuItemPayload = {
  categoryId: 'cat-1',
  name: 'Espresso',
  description: 'Doble shot',
  price: 15.5,
};

const BASE_PAYLOAD: CreateCoffeeShopPayload = {
  name: 'Café Central',
  slug: 'cafe-central',
  address: 'Calle Bolívar 123',
  latitude: -17.966667,
  longitude: -67.116667,
};

const HOURS_PAYLOAD: OpeningHoursPayload = {
  hours: [{ dayOfWeek: 1, open: '08:00', close: '20:00' }],
};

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
    expect(html).toContain('URL de portada');
    expect(html).toContain('Descripción');
  });

  it('starts the create flow as a three-step wizard with a cancel and a next action', () => {
    const html = render();
    expect(html).toContain('Cancelar');
    expect(html).toContain('Siguiente');
    expect(html).toContain('Paso 1 de 3');
    expect(html).toContain('Datos base');
    expect(html).toContain('Horarios');
    expect(html).toContain('Menú');
    expect(html).not.toContain('Crear cafetería');
    expect(html).toContain('bg-crema-gold');
  });

  it('shows the status select only when the actor can manage the status', () => {
    const superadmin = render({ canManageStatus: true });
    expect(superadmin).toContain('id="coffee-shop-status"');
    expect(superadmin).toContain('name="status"');
    expect(superadmin).toContain('Borrador');
    expect(superadmin).toContain('Activa');
    expect(superadmin).toContain('Suspendida');

    const owner = render({ canManageStatus: false });
    expect(owner).not.toContain('coffee-shop-status');
    expect(owner).not.toContain('name="status"');
  });

  it('renders edit mode prefilled with the existing coffee shop', () => {
    const html = render({
      coffeeShop: {
        ...CREATED_SHOP,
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
        instagram: null,
        coverUrl: 'https://cdn.cofi.bo/portada.jpg',
        openingHours: [],
        menu: [],
      },
      onUpdate: vi.fn(async () => undefined),
    });

    expect(html).toContain('Editar cafetería');
    expect(html).toContain('Guardar cambios');
    expect(html).toContain('value="Café Central"');
    expect(html).toContain('value="cafe-central"');
    expect(html).toContain('value="Calle Bolívar 123"');
    expect(html).toContain('value="+591 71234567"');
    expect(html).toContain('value="https://cdn.cofi.bo/portada.jpg"');
    expect(html).not.toContain('Paso 1 de 3');
  });

  it('renders status on edit only for SUPERADMIN and never offers the wizard', () => {
    const shop = {
      ...CREATED_SHOP,
      description: null,
      phone: null,
      whatsapp: null,
      instagram: null,
      coverUrl: null,
      openingHours: [],
      menu: [],
    };

    const superadmin = render({
      coffeeShop: shop,
      canManageStatus: true,
      onUpdate: vi.fn(async () => undefined),
    });
    expect(superadmin).toContain('id="coffee-shop-status"');
    expect(superadmin).toMatch(/value="ACTIVE"[^>]*selected/);

    const owner = render({
      coffeeShop: shop,
      canManageStatus: false,
      onUpdate: vi.fn(async () => undefined),
    });
    expect(owner).not.toContain('coffee-shop-status');
    expect(owner).not.toContain('name="status"');
  });
});

describe('CoffeeShopWizardHoursStep', () => {
  it('renders the seven days with open and close time inputs', () => {
    const html = ReactDOMServer.renderToString(
      React.createElement(CoffeeShopWizardHoursStep, {
        hours: buildOpeningHoursDraft([]),
        onChange: vi.fn(),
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
    expect(html).toContain('aria-label="Cierre Domingo"');
    expect(html.match(/type="time"/g)).toHaveLength(14);
  });

  it('shows the prefilled draft values', () => {
    const hours = buildOpeningHoursDraft([]);
    hours[1] = { open: '08:00', close: '20:00' };

    const html = ReactDOMServer.renderToString(
      React.createElement(CoffeeShopWizardHoursStep, {
        hours,
        onChange: vi.fn(),
      }),
    );

    expect(html).toContain('value="08:00"');
    expect(html).toContain('value="20:00"');
    expect(html).toMatch(/aria-label="Apertura Martes"[^>]*value=""/);
  });
});

describe('CoffeeShopWizardMenuStep', () => {
  function renderStep(
    overrides: Partial<
      React.ComponentProps<typeof CoffeeShopWizardMenuStep>
    > = {},
  ) {
    return ReactDOMServer.renderToString(
      React.createElement(CoffeeShopWizardMenuStep, {
        items: [{ key: 'item-1', payload: MENU_DRAFT }],
        categories: CATEGORIES,
        categoriesLoading: false,
        categoriesError: null,
        onRetryCategories: vi.fn(),
        onOpenAddItem: vi.fn(),
        onRemoveItem: vi.fn(),
        ...overrides,
      }),
    );
  }

  it('lists drafted items with category, price and a remove action', () => {
    const html = renderStep();

    expect(html).toContain('Espresso');
    expect(html).toContain('Clásicos');
    expect(html).toContain('Bs 15.50');
    expect(html).toContain('aria-label="Quitar Espresso"');
    expect(html).toContain('Agregar ítem');
  });

  it('renders an empty state that can be skipped', () => {
    const html = renderStep({ items: [] });

    expect(html).toContain('Sin ítems');
    expect(html).toContain('Podés crear la cafetería sin menú');
  });

  it('shows a categories error with a retry action', () => {
    const html = renderStep({
      items: [],
      categories: [],
      categoriesError: 'No se pudieron cargar las categorías',
    });

    expect(html).toContain('role="alert"');
    expect(html).toContain('No se pudieron cargar las categorías');
    expect(html).toContain('Reintentar');
  });
});

describe('CoffeeShopWizardFooter', () => {
  function renderFooter(
    overrides: Partial<
      React.ComponentProps<typeof CoffeeShopWizardFooter>
    > = {},
  ) {
    return ReactDOMServer.renderToString(
      React.createElement(CoffeeShopWizardFooter, {
        step: 1,
        submitting: false,
        retrying: false,
        onCancel: vi.fn(),
        onBack: vi.fn(),
        ...overrides,
      }),
    );
  }

  it('shows Anterior and Siguiente between steps', () => {
    const html = renderFooter({ step: 2 });
    expect(html).toContain('Anterior');
    expect(html).toContain('Siguiente');
    expect(html).toContain('Cancelar');
  });

  it('labels the final action Crear cafetería and disables it while creating', () => {
    const idle = renderFooter({ step: 3 });
    expect(idle).toContain('Crear cafetería');

    const submitting = renderFooter({ step: 3, submitting: true });
    expect(submitting).toContain('Creando…');
    expect(submitting).toMatch(/disabled/);
  });

  it('offers a retry label once the shop already exists', () => {
    expect(renderFooter({ step: 3, retrying: true })).toContain('Reintentar');
  });
});

describe('submitCoffeeShopWizard', () => {
  const MENU_ITEMS = [
    { key: 'item-1', payload: MENU_DRAFT },
    {
      key: 'item-2',
      payload: {
        categoryId: 'cat-2',
        name: 'Latte',
        price: 18,
      } satisfies CreateMenuItemPayload,
    },
  ];

  it('creates the coffee shop, saves the hours and creates each menu item', async () => {
    const calls: string[] = [];
    const result = await submitCoffeeShopWizard({
      basePayload: BASE_PAYLOAD,
      hours: HOURS_PAYLOAD,
      menuItems: MENU_ITEMS,
      progress: INITIAL_WIZARD_PROGRESS,
      actions: {
        createCoffeeShop: async () => {
          calls.push('create');
          return { id: 'cs-1' };
        },
        saveOpeningHours: async (id, payload) => {
          calls.push(`hours:${id}:${payload.hours.length}`);
        },
        createMenuItem: async (id, payload) => {
          calls.push(`menu:${id}:${payload.name}`);
        },
      },
    });

    expect(result.error).toBeNull();
    expect(result.progress).toEqual({
      createdId: 'cs-1',
      hoursSaved: true,
      createdItemKeys: ['item-1', 'item-2'],
    });
    expect(calls).toEqual([
      'create',
      'hours:cs-1:1',
      'menu:cs-1:Espresso',
      'menu:cs-1:Latte',
    ]);
  });

  it('skips hours and menu when they are empty', async () => {
    const saveOpeningHours = vi.fn(async () => undefined);
    const createMenuItem = vi.fn(async () => undefined);

    const result = await submitCoffeeShopWizard({
      basePayload: BASE_PAYLOAD,
      hours: { hours: [] },
      menuItems: [],
      progress: INITIAL_WIZARD_PROGRESS,
      actions: {
        createCoffeeShop: async () => ({ id: 'cs-1' }),
        saveOpeningHours,
        createMenuItem,
      },
    });

    expect(result.error).toBeNull();
    expect(result.progress.createdId).toBe('cs-1');
    expect(saveOpeningHours).not.toHaveBeenCalled();
    expect(createMenuItem).not.toHaveBeenCalled();
  });

  it('keeps createdId null when the initial create fails', async () => {
    const result = await submitCoffeeShopWizard({
      basePayload: BASE_PAYLOAD,
      hours: HOURS_PAYLOAD,
      menuItems: MENU_ITEMS,
      progress: INITIAL_WIZARD_PROGRESS,
      actions: {
        createCoffeeShop: async () => {
          throw new Error('slug taken');
        },
        saveOpeningHours: vi.fn(async () => undefined),
        createMenuItem: vi.fn(async () => undefined),
      },
    });

    expect(result.error).toBeInstanceOf(Error);
    expect(result.progress.createdId).toBeNull();
    expect(result.progress.createdItemKeys).toEqual([]);
  });

  it('retries only the remaining steps with the created id, never re-creating the shop', async () => {
    let failHours = true;
    let failSecondItem = true;
    const createCoffeeShop = vi.fn(async () => ({ id: 'cs-1' }));
    const saveOpeningHours = vi.fn(async () => {
      if (failHours) throw new Error('hours failed');
    });
    const createMenuItem = vi.fn(
      async (_id: string, payload: CreateMenuItemPayload) => {
        if (payload.name === 'Latte' && failSecondItem) {
          throw new Error('menu failed');
        }
      },
    );
    const actions = {
      createCoffeeShop,
      saveOpeningHours,
      createMenuItem,
    };

    const first = await submitCoffeeShopWizard({
      basePayload: BASE_PAYLOAD,
      hours: HOURS_PAYLOAD,
      menuItems: MENU_ITEMS,
      progress: INITIAL_WIZARD_PROGRESS,
      actions,
    });
    expect(first.error).toBeInstanceOf(Error);
    expect(first.progress).toEqual({
      createdId: 'cs-1',
      hoursSaved: false,
      createdItemKeys: [],
    });
    expect(createCoffeeShop).toHaveBeenCalledTimes(1);
    expect(saveOpeningHours).toHaveBeenCalledTimes(1);
    expect(createMenuItem).not.toHaveBeenCalled();

    failHours = false;
    const second = await submitCoffeeShopWizard({
      basePayload: BASE_PAYLOAD,
      hours: HOURS_PAYLOAD,
      menuItems: MENU_ITEMS,
      progress: first.progress,
      actions,
    });
    expect(second.error).toBeInstanceOf(Error);
    expect(second.progress).toEqual({
      createdId: 'cs-1',
      hoursSaved: true,
      createdItemKeys: ['item-1'],
    });
    expect(createCoffeeShop).toHaveBeenCalledTimes(1);
    expect(saveOpeningHours).toHaveBeenCalledTimes(2);
    expect(createMenuItem).toHaveBeenCalledTimes(2);

    failSecondItem = false;
    const third = await submitCoffeeShopWizard({
      basePayload: BASE_PAYLOAD,
      hours: HOURS_PAYLOAD,
      menuItems: MENU_ITEMS,
      progress: second.progress,
      actions,
    });
    expect(third.error).toBeNull();
    expect(third.progress).toEqual({
      createdId: 'cs-1',
      hoursSaved: true,
      createdItemKeys: ['item-1', 'item-2'],
    });
    expect(createCoffeeShop).toHaveBeenCalledTimes(1);
    expect(saveOpeningHours).toHaveBeenCalledTimes(2);
    expect(createMenuItem).toHaveBeenCalledTimes(3);
  });
});
