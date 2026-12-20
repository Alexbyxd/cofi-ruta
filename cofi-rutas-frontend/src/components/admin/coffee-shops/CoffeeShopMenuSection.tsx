'use client';

import React, { useState } from 'react';
import { Ban, Pencil, Plus } from 'lucide-react';
import type {
  CategoryRow,
  CreateMenuItemPayload,
  DecimalValue,
  MenuItemRow,
  UpdateMenuItemPayload,
} from '../../../types/coffee-shops';
import { MenuItemFormModal } from './MenuItemFormModal';
import { ArchiveMenuItemModal } from './ArchiveMenuItemModal';

export interface CoffeeShopMenuSectionProps {
  menu: MenuItemRow[];
  categories: CategoryRow[];
  categoriesError?: string | null;
  onCreate: (payload: CreateMenuItemPayload) => Promise<void>;
  onUpdate: (itemId: string, payload: UpdateMenuItemPayload) => Promise<void>;
  onArchive: (itemId: string) => Promise<void>;
}

const FRAME_CLASS =
  'bg-white rounded-lg brutal-border shadow-brutal overflow-hidden';
const ACTION_BUTTON_CLASS =
  'w-8 h-8 rounded-lg border-2 border-espresso-ink shadow-brutal-sm bg-white text-espresso-ink flex items-center justify-center transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-40 disabled:cursor-not-allowed disabled:active:translate-x-0 disabled:active:translate-y-0';

/** Los precios son `Decimal`: se muestran siempre con dos decimales. */
export function formatPrice(value: DecimalValue): string {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return String(value);
  return `Bs ${numeric.toFixed(2)}`;
}

/**
 * Menú de la cafetería dentro de la ficha (S2).
 *
 * Lista los ítems con su categoría global, precio y chips de disponibilidad.
 * El alta y la edición viven en `MenuItemFormModal`; la baja es lógica
 * (`archivedAt`) y se confirma en `ArchiveMenuItemModal`, nunca con el
 * `confirm` del navegador. Los ítems archivados quedan visibles pero sin
 * acciones.
 */
export const CoffeeShopMenuSection: React.FC<CoffeeShopMenuSectionProps> = ({
  menu,
  categories,
  categoriesError,
  onCreate,
  onUpdate,
  onArchive,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItemRow | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<MenuItemRow | null>(null);

  const openCreate = () => {
    setEditingItem(null);
    setFormOpen(true);
  };

  const openEdit = (item: MenuItemRow) => {
    setEditingItem(item);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingItem(null);
  };

  const handleCreate = async (payload: CreateMenuItemPayload) => {
    await onCreate(payload);
  };

  const handleUpdate = async (itemId: string, payload: UpdateMenuItemPayload) => {
    await onUpdate(itemId, payload);
  };

  const handleArchiveConfirm = async () => {
    if (!archiveTarget) return;
    await onArchive(archiveTarget.id);
    setArchiveTarget(null);
  };

  return (
    <div className="flex flex-col gap-3">
      <section aria-label="Menú de la cafetería" className={FRAME_CLASS}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-espresso-ink bg-crema-gold px-4 py-3">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-[0.02em] text-espresso-ink">
              Menú
            </h3>
            <span className="font-[family-name:var(--font-dm-sans)] text-xs font-semibold text-espresso-ink/70">
              {menu.length} {menu.length === 1 ? 'ítem' : 'ítems'}
            </span>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg brutal-border bg-white px-3 py-1.5 font-display text-[11px] font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          >
            <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
            Nuevo ítem
          </button>
        </div>

        {categoriesError && (
          <p
            role="alert"
            className="border-b-2 border-espresso-ink bg-[#FFDAD6] px-4 py-2 font-[family-name:var(--font-dm-sans)] text-xs font-semibold text-[#93000A]"
          >
            {categoriesError}
          </p>
        )}

        {menu.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <p className="font-display text-base font-black uppercase tracking-tight text-espresso-ink">
              Sin ítems en el menú
            </p>
            <p className="mt-1 max-w-md font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink/70">
              Cargá el primer ítem para que aparezca en la ficha pública de la
              cafetería.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-4 inline-flex items-center gap-2 rounded-lg brutal-border bg-white px-4 py-2 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
              Nuevo ítem
            </button>
          </div>
        ) : (
          <ul className="divide-y-2 divide-espresso-ink">
            {menu.map((item) => {
              const archived = Boolean(item.archivedAt);

              return (
                <li
                  key={item.id}
                  className="flex flex-col gap-3 bg-white p-4 transition-colors hover:bg-[#FFF8F0] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-[family-name:var(--font-dm-sans)] text-sm font-bold text-espresso-ink">
                        {item.name}
                      </span>
                      <span className="rounded-full border-2 border-espresso-ink bg-white px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide shadow-brutal-sm text-espresso-ink">
                        {item.categoryName}
                      </span>
                      {item.isAvailable ? (
                        <span className="rounded-full border-2 border-espresso-ink bg-leaf-green px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide text-white shadow-brutal-sm">
                          Disponible
                        </span>
                      ) : (
                        <span className="rounded-full border-2 border-espresso-ink bg-[#F3EDE5] px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide text-espresso-ink/60 shadow-brutal-sm">
                          Agotado
                        </span>
                      )}
                      {item.isFeatured && (
                        <span className="rounded-full border-2 border-espresso-ink bg-crema-gold px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide text-espresso-ink shadow-brutal-sm">
                          Destacado
                        </span>
                      )}
                      {archived && (
                        <span className="rounded-full border-2 border-espresso-ink bg-[#F3EDE5] px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide text-espresso-ink/60 shadow-brutal-sm">
                          Archivado
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <p className="mt-1 font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink/70">
                        {item.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span className="font-display text-sm font-bold text-espresso-ink">
                      {formatPrice(item.price)}
                    </span>
                    {!archived && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          aria-label={`Editar ${item.name}`}
                          title="Editar ítem"
                          className={ACTION_BUTTON_CLASS}
                        >
                          <Pencil size={15} strokeWidth={2.5} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setArchiveTarget(item)}
                          aria-label={`Archivar ${item.name}`}
                          title="Archivar ítem"
                          className={ACTION_BUTTON_CLASS}
                        >
                          <Ban size={15} strokeWidth={2.5} aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {formOpen && (
        <MenuItemFormModal
          key={editingItem?.id ?? 'new-menu-item'}
          isOpen={formOpen}
          item={editingItem}
          categories={categories}
          onClose={closeForm}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
        />
      )}

      <ArchiveMenuItemModal
        key={archiveTarget?.id ?? 'no-archive-target'}
        isOpen={archiveTarget !== null}
        item={archiveTarget}
        onClose={() => {
          if (archiveTarget) setArchiveTarget(null);
        }}
        onConfirm={handleArchiveConfirm}
      />
    </div>
  );
};
