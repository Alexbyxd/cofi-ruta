'use client';

import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  createMenuItemPayloadSchema,
  updateMenuItemPayloadSchema,
  type CategoryRow,
  type CreateMenuItemPayload,
  type DecimalValue,
  type MenuItemRow,
  type UpdateMenuItemPayload,
} from '../../../types/coffee-shops';
import {
  CoffeeShopsApiError,
  coffeeShopsErrorMessage,
} from '../../../services/coffee-shops.service';

export interface MenuItemFormModalProps {
  isOpen: boolean;
  item: MenuItemRow | null;
  categories: CategoryRow[];
  onClose: () => void;
  onCreate: (payload: CreateMenuItemPayload) => Promise<void>;
  onUpdate: (itemId: string, payload: UpdateMenuItemPayload) => Promise<void>;
}

type FieldName =
  | 'categoryId'
  | 'name'
  | 'description'
  | 'price'
  | 'sortOrder';

type FieldErrors = Partial<Record<FieldName, string>>;

const FIELD_NAMES: FieldName[] = [
  'categoryId',
  'name',
  'description',
  'price',
  'sortOrder',
];

const LABEL_CLASS =
  'font-display text-[11px] font-bold uppercase tracking-[0.06em] text-espresso-ink';
const INPUT_CLASS =
  'brutal-input w-full px-3 py-2.5 font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink placeholder:text-espresso-ink/50';

function priceToInput(value: DecimalValue): string {
  const numeric = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(numeric) ? String(numeric) : '';
}

function invalidStyle(hasError: boolean): React.CSSProperties | undefined {
  return hasError
    ? { borderColor: '#BA1A1A', boxShadow: '2px 2px 0px 0px #BA1A1A' }
    : undefined;
}

function FieldMessage({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1 font-[family-name:var(--font-dm-sans)] text-xs text-[#BA1A1A]">
      {message}
    </p>
  );
}

function issuesToFieldErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>,
): FieldErrors {
  return issues.reduce<FieldErrors>((accumulator, issue) => {
    const field = String(issue.path[0] ?? '') as FieldName;
    if (FIELD_NAMES.includes(field) && !accumulator[field]) {
      accumulator[field] = issue.message;
    }
    return accumulator;
  }, {});
}

/**
 * Modal de alta y edición de un ítem del menú (S2).
 *
 * `categoryId` viene de `Category`, que es global: la pantalla carga las
 * categorías con `GET /admin/categories` y las pasa como prop. La baja no se
 * hace acá: es lógica (`archivedAt`) y tiene su propio modal de confirmación.
 */
export const MenuItemFormModal: React.FC<MenuItemFormModalProps> = ({
  isOpen,
  item,
  categories,
  onClose,
  onCreate,
  onUpdate,
}) => {
  const isEditing = item !== null;
  const [categoryId, setCategoryId] = useState(
    item?.categoryId ?? categories[0]?.id ?? '',
  );
  const [name, setName] = useState(item?.name ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [price, setPrice] = useState(
    item ? priceToInput(item.price) : '',
  );
  const [isAvailable, setIsAvailable] = useState(item?.isAvailable ?? true);
  const [isFeatured, setIsFeatured] = useState(item?.isFeatured ?? false);
  const [sortOrder, setSortOrder] = useState(
    item ? String(item.sortOrder) : '0',
  );
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, submitting]);

  if (!isOpen) return null;

  const applyRequestError = (error: unknown) => {
    setSubmitError(coffeeShopsErrorMessage(error));
    if (error instanceof CoffeeShopsApiError) {
      setFieldErrors(error.fieldErrors as FieldErrors);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    setFieldErrors({});

    const raw = {
      categoryId,
      name,
      description,
      price: price.trim() === '' ? Number.NaN : Number(price),
      isAvailable,
      isFeatured,
      sortOrder: sortOrder.trim() === '' ? undefined : Number(sortOrder),
    };

    if (isEditing && item) {
      const parsed = updateMenuItemPayloadSchema.safeParse(raw);
      if (!parsed.success) {
        setFieldErrors(issuesToFieldErrors(parsed.error.issues));
        return;
      }

      const payload: UpdateMenuItemPayload = { ...parsed.data };
      if (!payload.description) delete payload.description;

      setSubmitting(true);
      try {
        await onUpdate(item.id, payload);
        setSubmitting(false);
        onClose();
      } catch (error) {
        setSubmitting(false);
        applyRequestError(error);
      }
      return;
    }

    const parsed = createMenuItemPayloadSchema.safeParse(raw);
    if (!parsed.success) {
      setFieldErrors(issuesToFieldErrors(parsed.error.issues));
      return;
    }

    const payload: CreateMenuItemPayload = { ...parsed.data };
    if (!payload.description) delete payload.description;

    setSubmitting(true);
    try {
      await onCreate(payload);
      setSubmitting(false);
      onClose();
    } catch (error) {
      setSubmitting(false);
      applyRequestError(error);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center overflow-y-auto bg-espresso-ink/40 p-4 sm:items-center"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="menu-item-modal-title"
        className="w-full max-w-[520px] rounded-lg brutal-border bg-white p-5 shadow-brutal-lg sm:p-6"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="font-display text-[11px] font-bold uppercase tracking-[0.06em] text-deep-mocha">
              {isEditing ? 'Ítem del menú' : 'Menú'}
            </p>
            <h2
              id="menu-item-modal-title"
              className="mt-1 font-display text-xl font-black uppercase leading-none tracking-tight text-espresso-ink"
            >
              {isEditing ? 'Editar ítem' : 'Nuevo ítem'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Cerrar modal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-espresso-ink bg-white text-espresso-ink shadow-brutal-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-40"
          >
            <X size={16} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="menu-item-category" className={LABEL_CLASS}>
              Categoría
            </label>
            <select
              id="menu-item-category"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              aria-invalid={Boolean(fieldErrors.categoryId)}
              style={invalidStyle(Boolean(fieldErrors.categoryId))}
              className={`${INPUT_CLASS} mt-1`}
            >
              {categories.length === 0 && (
                <option value="">Sin categorías disponibles</option>
              )}
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            <FieldMessage message={fieldErrors.categoryId} />
          </div>

          <div>
            <label htmlFor="menu-item-name" className={LABEL_CLASS}>
              Nombre
            </label>
            <input
              id="menu-item-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="off"
              placeholder="Espresso"
              aria-invalid={Boolean(fieldErrors.name)}
              style={invalidStyle(Boolean(fieldErrors.name))}
              className={`${INPUT_CLASS} mt-1`}
            />
            <FieldMessage message={fieldErrors.name} />
          </div>

          <div>
            <label htmlFor="menu-item-description" className={LABEL_CLASS}>
              Descripción
            </label>
            <textarea
              id="menu-item-description"
              rows={2}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Doble shot de café de especialidad"
              aria-invalid={Boolean(fieldErrors.description)}
              style={invalidStyle(Boolean(fieldErrors.description))}
              className={`${INPUT_CLASS} mt-1 resize-y`}
            />
            <FieldMessage message={fieldErrors.description} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="menu-item-price" className={LABEL_CLASS}>
                Precio
              </label>
              <input
                id="menu-item-price"
                type="number"
                step="0.01"
                min="0"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                autoComplete="off"
                placeholder="15.50"
                aria-invalid={Boolean(fieldErrors.price)}
                style={invalidStyle(Boolean(fieldErrors.price))}
                className={`${INPUT_CLASS} mt-1`}
              />
              <FieldMessage message={fieldErrors.price} />
            </div>

            <div>
              <label htmlFor="menu-item-sort-order" className={LABEL_CLASS}>
                Orden
              </label>
              <input
                id="menu-item-sort-order"
                type="number"
                step="1"
                value={sortOrder}
                onChange={(event) => setSortOrder(event.target.value)}
                autoComplete="off"
                placeholder="0"
                aria-invalid={Boolean(fieldErrors.sortOrder)}
                style={invalidStyle(Boolean(fieldErrors.sortOrder))}
                className={`${INPUT_CLASS} mt-1`}
              />
              <FieldMessage message={fieldErrors.sortOrder} />
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:gap-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={isAvailable}
                aria-label="Ítem disponible"
                onClick={() => setIsAvailable((value) => !value)}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded border-[3px] border-espresso-ink bg-white"
                style={isAvailable ? { backgroundColor: '#E59840' } : undefined}
              >
                {isAvailable && (
                  <Check
                    size={15}
                    strokeWidth={3.5}
                    className="text-espresso-ink"
                    aria-hidden="true"
                  />
                )}
              </button>
              <span className="font-[family-name:var(--font-dm-sans)] text-sm font-medium text-espresso-ink">
                Disponible
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={isFeatured}
                aria-label="Ítem destacado"
                onClick={() => setIsFeatured((value) => !value)}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded border-[3px] border-espresso-ink bg-white"
                style={isFeatured ? { backgroundColor: '#E59840' } : undefined}
              >
                {isFeatured && (
                  <Check
                    size={15}
                    strokeWidth={3.5}
                    className="text-espresso-ink"
                    aria-hidden="true"
                  />
                )}
              </button>
              <span className="font-[family-name:var(--font-dm-sans)] text-sm font-medium text-espresso-ink">
                Destacado
              </span>
            </div>
          </div>

          {submitError && (
            <div
              role="alert"
              className="rounded-lg border-2 bg-[#FFDAD6] px-3 py-2 font-[family-name:var(--font-dm-sans)] text-xs font-semibold text-[#93000A]"
              style={{ borderColor: '#BA1A1A' }}
            >
              {submitError}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t-2 border-dashed border-espresso-ink/40 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg brutal-border bg-white px-4 py-2.5 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`rounded-lg brutal-border bg-crema-gold px-4 py-2.5 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                submitting
                  ? 'translate-x-[2px] translate-y-[2px] shadow-none'
                  : 'hover:bg-gold-light active:translate-x-[2px] active:translate-y-[2px] active:shadow-none'
              }`}
            >
              {submitting
                ? 'Guardando…'
                : isEditing
                  ? 'Guardar cambios'
                  : 'Crear ítem'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
