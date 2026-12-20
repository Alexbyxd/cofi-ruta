'use client';

import React from 'react';
import {
  ArrowUp,
  Badge,
  Ban,
  Check,
  Coffee,
  List,
  Pencil,
  Store,
  Users,
} from 'lucide-react';
import type { CoffeeShopCounts } from '../../../types/coffee-shops';

export interface CoffeeShopStatsProps {
  counts: CoffeeShopCounts;
}

function percentOf(value: number, total: number): string {
  if (total <= 0) return '0%';
  return `${(value / total) * 100}%`;
}

/**
 * Stat cards del listado de cafeterías (S2, S4, S5).
 *
 * Las cuatro cards salen del bloque `counts` de la API: Cafeterías, Activas,
 * Membresías de staff e Ítems de menú. La card de staff no desglosa roles ni
 * cafeterías con staff porque el contrato sólo expone el total.
 */
export function CoffeeShopStats({ counts }: CoffeeShopStatsProps) {
  const activePercent =
    counts.total > 0 ? Math.round((counts.active / counts.total) * 100) : 0;
  const breakdownLabel = `${counts.active} activas, ${counts.draft} en borrador, ${counts.suspended} suspendidas`;
  const menuAverage =
    counts.total > 0 ? Math.round(counts.menuItems / counts.total) : null;

  return (
    <section
      aria-label="Estadísticas de cafeterías"
      className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4"
    >
      <article className="flex items-start gap-3 rounded-lg brutal-border bg-white p-3.5 shadow-brutal">
        <span
          className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-lg brutal-border bg-crema-gold shadow-brutal-sm"
          aria-hidden="true"
        >
          <Coffee size={22} strokeWidth={2.5} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[26px] font-black leading-none text-espresso-ink">
            {counts.total}
          </p>
          <p className="mt-0.5 font-display text-[10px] font-bold uppercase tracking-[0.06em] text-deep-mocha">
            Cafeterías
          </p>
          <p className="mt-1 flex flex-wrap gap-x-2 gap-y-1 font-[family-name:var(--font-dm-sans)] text-[11px] text-on-surface-variant">
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Check size={11} strokeWidth={2.5} aria-hidden="true" />
              {`${counts.active} activas`}
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Pencil size={11} strokeWidth={2.5} aria-hidden="true" />
              {`${counts.draft} borrador`}
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Ban size={11} strokeWidth={2.5} aria-hidden="true" />
              {`${counts.suspended} suspendidas`}
            </span>
          </p>
          <div
            className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full border-2 border-espresso-ink bg-surface-container"
            role="img"
            aria-label={breakdownLabel}
          >
            {counts.active > 0 && (
              <span
                className="block h-full bg-leaf-green"
                style={{ width: percentOf(counts.active, counts.total) }}
              />
            )}
            {counts.draft > 0 && (
              <span
                className="block h-full bg-crema-gold"
                style={{ width: percentOf(counts.draft, counts.total) }}
              />
            )}
            {counts.suspended > 0 && (
              <span
                className="block h-full bg-espresso-ink"
                style={{ width: percentOf(counts.suspended, counts.total) }}
              />
            )}
          </div>
        </div>
      </article>

      <article className="flex items-start gap-3 rounded-lg brutal-border bg-white p-3.5 shadow-brutal">
        <span
          className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-lg brutal-border bg-leaf-green text-white shadow-brutal-sm"
          aria-hidden="true"
        >
          <Check size={22} strokeWidth={2.5} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[26px] font-black leading-none text-espresso-ink">
            {counts.active}
          </p>
          <p className="mt-0.5 font-display text-[10px] font-bold uppercase tracking-[0.06em] text-deep-mocha">
            Activas
          </p>
          <p className="mt-1 flex flex-wrap gap-x-2 gap-y-1 font-[family-name:var(--font-dm-sans)] text-[11px] text-on-surface-variant">
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <ArrowUp size={11} strokeWidth={2.5} aria-hidden="true" />
              {`${activePercent} % del total`}
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Store size={11} strokeWidth={2.5} aria-hidden="true" />
              abiertas al público
            </span>
          </p>
          <div
            className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full border-2 border-espresso-ink bg-surface-container"
            role="img"
            aria-label={`${activePercent} % activas`}
          >
            {counts.active > 0 && (
              <span
                className="block h-full bg-leaf-green"
                style={{ width: `${activePercent}%` }}
              />
            )}
          </div>
        </div>
      </article>

      <article className="flex items-start gap-3 rounded-lg brutal-border bg-white p-3.5 shadow-brutal">
        <span
          className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-lg brutal-border bg-terracotta text-white shadow-brutal-sm"
          aria-hidden="true"
        >
          <Badge size={22} strokeWidth={2.5} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[26px] font-black leading-none text-espresso-ink">
            {counts.staff}
          </p>
          <p className="mt-0.5 font-display text-[10px] font-bold uppercase tracking-[0.06em] text-deep-mocha">
            Membresías de staff
          </p>
          <p className="mt-1 flex flex-wrap gap-x-2 gap-y-1 font-[family-name:var(--font-dm-sans)] text-[11px] text-on-surface-variant">
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Users size={11} strokeWidth={2.5} aria-hidden="true" />
              OWNER · MANAGER · STAFF
            </span>
          </p>
        </div>
      </article>

      <article className="flex items-start gap-3 rounded-lg brutal-border bg-white p-3.5 shadow-brutal">
        <span
          className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-lg brutal-border bg-frappe-toffee shadow-brutal-sm"
          aria-hidden="true"
        >
          <List size={22} strokeWidth={2.5} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[26px] font-black leading-none text-espresso-ink">
            {counts.menuItems}
          </p>
          <p className="mt-0.5 font-display text-[10px] font-bold uppercase tracking-[0.06em] text-deep-mocha">
            Ítems de menú
          </p>
          <p className="mt-1 flex flex-wrap gap-x-2 gap-y-1 font-[family-name:var(--font-dm-sans)] text-[11px] text-on-surface-variant">
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Coffee size={11} strokeWidth={2.5} aria-hidden="true" />
              {menuAverage !== null
                ? `${menuAverage} por cafetería en promedio`
                : 'sin cafeterías registradas'}
            </span>
          </p>
        </div>
      </article>
    </section>
  );
}
