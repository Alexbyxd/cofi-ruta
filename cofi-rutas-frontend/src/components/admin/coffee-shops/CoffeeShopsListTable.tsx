'use client';

import React from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  Coffee,
  Eye,
  List,
  MapPin,
  Pencil,
  Plus,
  Store,
  Users,
} from 'lucide-react';
import type { CoffeeShopRow } from '../../../types/coffee-shops';
import { CoffeeShopStatusChip } from './CoffeeShopStatusChip';

export interface CoffeeShopsListTableProps {
  coffeeShops: CoffeeShopRow[];
  isLoading: boolean;
  error: string | null;
  onRetry?: () => void;
  onCreate?: () => void;
  onOpen?: (coffeeShop: CoffeeShopRow) => void;
  onSuspend?: (coffeeShop: CoffeeShopRow) => void;
  canSuspend?: boolean;
  suspendingId?: string | null;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
}

const FRAME_CLASS =
  'bg-white rounded-lg brutal-border shadow-brutal overflow-hidden';
const HEADER_CLASS =
  'bg-crema-gold border-b-[3px] border-espresso-ink px-4 py-3 font-display text-xs font-bold uppercase tracking-[0.02em] text-espresso-ink';
const TH_CLASS =
  'px-4 py-3 font-display text-[10px] font-bold uppercase tracking-[0.04em] text-espresso-ink';
const TH_INNER_CLASS = 'inline-flex items-center gap-1.5';
const ACTION_BUTTON_CLASS =
  'w-8 h-8 rounded-lg border-2 border-espresso-ink shadow-brutal-sm bg-white text-espresso-ink flex items-center justify-center transition-all hover:bg-surface active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-40 disabled:cursor-not-allowed disabled:active:translate-x-0 disabled:active:translate-y-0 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-crema-gold';
const ROW_CLASS =
  'cursor-pointer border-b-2 border-espresso-ink bg-white transition-colors last:border-b-0 hover:bg-surface focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[-3px] focus-visible:outline-crema-gold';

function neighborhoodOf(shop: CoffeeShopRow): string {
  return shop.neighborhood?.trim() || '—';
}

function menuCountOf(shop: CoffeeShopRow): string {
  return shop.menuCount === undefined ? '—' : String(shop.menuCount);
}

function RowActions({
  shop,
  onOpen,
  onSuspend,
  canSuspend,
  suspendingId,
}: {
  shop: CoffeeShopRow;
  onOpen?: (coffeeShop: CoffeeShopRow) => void;
  onSuspend?: (coffeeShop: CoffeeShopRow) => void;
  canSuspend: boolean;
  suspendingId?: string | null;
}) {
  const canOfferSuspend =
    canSuspend && shop.status !== 'SUSPENDED' && Boolean(onSuspend);
  const suspendDisabled = suspendingId === shop.id;

  return (
    <div
      className="flex items-center justify-end gap-1.5"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => onOpen?.(shop)}
        aria-label={`Abrir ficha de ${shop.name}`}
        title="Abrir ficha"
        className={ACTION_BUTTON_CLASS}
      >
        <Eye size={15} strokeWidth={2.5} aria-hidden="true" />
      </button>
      {canOfferSuspend && (
        <button
          type="button"
          disabled={suspendDisabled}
          onClick={() => onSuspend?.(shop)}
          aria-label={`Suspender ${shop.name}`}
          title={
            suspendDisabled
              ? 'Suspendiendo cafetería'
              : 'Suspender cafetería'
          }
          className={ACTION_BUTTON_CLASS}
        >
          <Ban size={15} strokeWidth={2.5} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function handleRowKeyDown(
  event: React.KeyboardEvent<HTMLElement>,
  onOpen: ((coffeeShop: CoffeeShopRow) => void) | undefined,
  shop: CoffeeShopRow,
) {
  if (event.target !== event.currentTarget) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    onOpen?.(shop);
  }
}

/**
 * Listado de cafeterías del panel (S2, S5).
 *
 * Desktop: tabla con cabecera Crema Gold, iconos en cada cabecera y fila con
 * tile de icono, slug como línea secundaria, barrio, estado, staff y menú.
 * Mobile (<sm): las filas colapsan a tarjetas apiladas dentro del mismo marco.
 * Carga, vacío y error viven dentro del marco, nunca en una tabla en blanco.
 */
export const CoffeeShopsListTable: React.FC<CoffeeShopsListTableProps> = ({
  coffeeShops,
  isLoading,
  error,
  onRetry,
  onCreate,
  onOpen,
  onSuspend,
  canSuspend = false,
  suspendingId,
  emptyActionLabel = 'Nueva cafetería',
  onEmptyAction,
}) => {
  if (isLoading) {
    return (
      <section
        aria-label="Cafeterías"
        aria-busy="true"
        className={FRAME_CLASS}
      >
        <div className={HEADER_CLASS}>
          <div className="flex items-center justify-between gap-2">
            <span>Listado de cafeterías</span>
            <span className="font-[family-name:var(--font-dm-sans)] text-xs font-semibold normal-case tracking-normal text-espresso-ink/70">
              Cargando cafeterías…
            </span>
          </div>
        </div>
        <div className="space-y-3 p-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              data-skeleton-row="true"
              className="h-12 animate-pulse rounded-lg border-2 border-espresso-ink/20 bg-[#F3EDE5]"
            />
          ))}
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section aria-label="Cafeterías" className={FRAME_CLASS}>
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg border-2 border-espresso-ink bg-[#FFDAD6] shadow-brutal-sm">
            <AlertTriangle
              size={24}
              strokeWidth={2.5}
              className="text-espresso-ink"
              aria-hidden="true"
            />
          </div>
          <h2 className="font-display text-lg font-black uppercase tracking-tight text-espresso-ink">
            No se pudo cargar
          </h2>
          <p className="mt-1 max-w-md font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink/70">
            {error}
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 rounded-lg brutal-border bg-white px-4 py-2 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          >
            Reintentar
          </button>
        </div>
      </section>
    );
  }

  if (coffeeShops.length === 0) {
    const emptyAction = onEmptyAction ?? onCreate;

    return (
      <section aria-label="Cafeterías" className={FRAME_CLASS}>
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg border-2 border-espresso-ink bg-crema-gold shadow-brutal-sm">
            <Store
              size={24}
              strokeWidth={2.5}
              className="text-espresso-ink"
              aria-hidden="true"
            />
          </div>
          <h2 className="font-display text-lg font-black uppercase tracking-tight text-espresso-ink">
            Sin cafeterías
          </h2>
          <p className="mt-1 max-w-md font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink/70">
            No hay cafeterías que coincidan con la búsqueda o los filtros
            actuales.
          </p>
          {emptyAction && (
            <button
              type="button"
              onClick={emptyAction}
              className="mt-4 inline-flex items-center gap-2 rounded-lg brutal-border bg-white px-4 py-2 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
              {emptyActionLabel}
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Cafeterías" className={FRAME_CLASS}>
      {/* Desktop table */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full border-collapse text-left">
          <thead className="bg-crema-gold">
            <tr className="border-b-[3px] border-espresso-ink">
              <th className={TH_CLASS}>
                <span className={TH_INNER_CLASS}>
                  <Coffee size={13} strokeWidth={2.5} aria-hidden="true" />
                  Cafetería
                </span>
              </th>
              <th className={TH_CLASS}>
                <span className={TH_INNER_CLASS}>
                  <MapPin size={13} strokeWidth={2.5} aria-hidden="true" />
                  Barrio
                </span>
              </th>
              <th className={TH_CLASS}>
                <span className={TH_INNER_CLASS}>
                  <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                  Estado
                </span>
              </th>
              <th className={TH_CLASS}>
                <span className={TH_INNER_CLASS}>
                  <Users size={13} strokeWidth={2.5} aria-hidden="true" />
                  Staff
                </span>
              </th>
              <th className={TH_CLASS}>
                <span className={TH_INNER_CLASS}>
                  <List size={13} strokeWidth={2.5} aria-hidden="true" />
                  Menú
                </span>
              </th>
              <th className={`${TH_CLASS} text-right`}>
                <span className={`${TH_INNER_CLASS} justify-end`}>
                  <Pencil size={13} strokeWidth={2.5} aria-hidden="true" />
                  Acciones
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {coffeeShops.map((shop) => (
              <tr
                key={shop.id}
                tabIndex={0}
                aria-label={`Ver ficha de ${shop.name}`}
                onClick={() => onOpen?.(shop)}
                onKeyDown={(event) => handleRowKeyDown(event, onOpen, shop)}
                className={ROW_CLASS}
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 border-espresso-ink bg-crema-gold shadow-brutal-sm"
                      aria-hidden="true"
                    >
                      <Coffee size={16} strokeWidth={2.5} />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-[family-name:var(--font-dm-sans)] text-[13px] font-bold text-espresso-ink">
                        {shop.name}
                      </span>
                      <span className="block truncate font-[family-name:var(--font-dm-sans)] text-[10.5px] text-on-surface-variant">
                        {`/${shop.slug}`}
                      </span>
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap font-[family-name:var(--font-dm-sans)] text-[12.5px] text-espresso-ink">
                    <MapPin size={13} strokeWidth={2.5} aria-hidden="true" />
                    {neighborhoodOf(shop)}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <CoffeeShopStatusChip status={shop.status} />
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 font-[family-name:var(--font-dm-sans)] text-[12.5px] font-semibold text-espresso-ink">
                    <Users size={13} strokeWidth={2.5} aria-hidden="true" />
                    {shop.staffCount}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 font-[family-name:var(--font-dm-sans)] text-[12.5px] font-semibold text-espresso-ink">
                    <List size={13} strokeWidth={2.5} aria-hidden="true" />
                    {menuCountOf(shop)}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <RowActions
                    shop={shop}
                    onOpen={onOpen}
                    onSuspend={onSuspend}
                    canSuspend={canSuspend}
                    suspendingId={suspendingId}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile stacked cards */}
      <div className="divide-y-2 divide-espresso-ink sm:hidden">
        {coffeeShops.map((shop) => (
          <article
            key={shop.id}
            tabIndex={0}
            aria-label={`Ver ficha de ${shop.name}`}
            onClick={() => onOpen?.(shop)}
            onKeyDown={(event) => handleRowKeyDown(event, onOpen, shop)}
            className="cursor-pointer space-y-3 bg-white p-4 transition-colors hover:bg-surface focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[-3px] focus-visible:outline-crema-gold"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 border-espresso-ink bg-crema-gold shadow-brutal-sm"
                  aria-hidden="true"
                >
                  <Coffee size={16} strokeWidth={2.5} />
                </span>
                <div className="min-w-0">
                  <h3 className="truncate font-[family-name:var(--font-dm-sans)] text-[13px] font-bold text-espresso-ink">
                    {shop.name}
                  </h3>
                  <p className="truncate font-[family-name:var(--font-dm-sans)] text-[10.5px] text-on-surface-variant">
                    {`/${shop.slug} · ${neighborhoodOf(shop)}`}
                  </p>
                </div>
              </div>
              <CoffeeShopStatusChip status={shop.status} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-3 font-[family-name:var(--font-dm-sans)] text-[12px] text-on-surface-variant">
                <span className="inline-flex items-center gap-1.5">
                  <Users size={13} strokeWidth={2.5} aria-hidden="true" />
                  {`${shop.staffCount} en staff`}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <List size={13} strokeWidth={2.5} aria-hidden="true" />
                  {`${menuCountOf(shop)} ítems`}
                </span>
              </span>
              <RowActions
                shop={shop}
                onOpen={onOpen}
                onSuspend={onSuspend}
                canSuspend={canSuspend}
                suspendingId={suspendingId}
              />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
