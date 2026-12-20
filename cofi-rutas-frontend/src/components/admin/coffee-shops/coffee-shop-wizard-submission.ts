import type {
  CreateCoffeeShopPayload,
  CreateMenuItemPayload,
  OpeningHoursPayload,
} from '../../../types/coffee-shops';

export interface CoffeeShopWizardMenuItem {
  key: string;
  payload: CreateMenuItemPayload;
}

export interface CoffeeShopWizardProgress {
  createdId: string | null;
  hoursSaved: boolean;
  createdItemKeys: string[];
}

export const INITIAL_WIZARD_PROGRESS: CoffeeShopWizardProgress = {
  createdId: null,
  hoursSaved: false,
  createdItemKeys: [],
};

export interface CoffeeShopWizardActions {
  createCoffeeShop: (
    payload: CreateCoffeeShopPayload,
  ) => Promise<{ id: string }>;
  saveOpeningHours: (
    coffeeShopId: string,
    payload: OpeningHoursPayload,
  ) => Promise<void>;
  createMenuItem: (
    coffeeShopId: string,
    payload: CreateMenuItemPayload,
  ) => Promise<void>;
}

export interface SubmitCoffeeShopWizardInput {
  basePayload: CreateCoffeeShopPayload;
  hours: OpeningHoursPayload;
  menuItems: CoffeeShopWizardMenuItem[];
  progress: CoffeeShopWizardProgress;
  actions: CoffeeShopWizardActions;
  onProgress?: (progress: CoffeeShopWizardProgress) => void;
}

export interface SubmitCoffeeShopWizardResult {
  progress: CoffeeShopWizardProgress;
  error: unknown | null;
}

/**
 * Orquesta el alta completa del wizard (S9): crea la cafetería, guarda los
 * horarios y crea cada ítem del menú. El `createdId` y lo ya creado quedan en
 * `progress`; si un paso posterior falla, el reintento sigue desde ahí y nunca
 * vuelve a hacer el `POST` inicial (el slug chocaría con
 * `409 COFFEE_SHOP_SLUG_TAKEN`).
 */
export async function submitCoffeeShopWizard(
  input: SubmitCoffeeShopWizardInput,
): Promise<SubmitCoffeeShopWizardResult> {
  let progress = input.progress;
  const commit = (next: CoffeeShopWizardProgress) => {
    progress = next;
    input.onProgress?.(next);
  };

  try {
    if (!progress.createdId) {
      const created = await input.actions.createCoffeeShop(input.basePayload);
      commit({ ...progress, createdId: created.id });
    }

    const createdId = progress.createdId;
    if (!createdId) {
      throw new Error('No se pudo obtener el id de la cafetería creada.');
    }

    if (input.hours.hours.length > 0 && !progress.hoursSaved) {
      await input.actions.saveOpeningHours(createdId, input.hours);
      commit({ ...progress, hoursSaved: true });
    }

    const savedKeys = new Set(progress.createdItemKeys);
    for (const item of input.menuItems) {
      if (savedKeys.has(item.key)) continue;
      await input.actions.createMenuItem(createdId, item.payload);
      savedKeys.add(item.key);
      commit({
        ...progress,
        createdItemKeys: [...progress.createdItemKeys, item.key],
      });
    }

    return { progress, error: null };
  } catch (error) {
    return { progress, error };
  }
}
