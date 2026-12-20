'use client';

import React from 'react';
import type { CoffeeShopStatus } from '../../../types/coffee-shops';

export interface CoffeeShopStatusFilterChipsProps {
  status: CoffeeShopStatus | null;
  onStatusChange: (status: CoffeeShopStatus | null) => void;
}

const STATUS_OPTIONS: Array<{ label: string; value: CoffeeShopStatus | null }> =
  [
    { label: 'Todas', value: null },
    { label: 'DRAFT', value: 'DRAFT' },
    { label: 'ACTIVE', value: 'ACTIVE' },
    { label: 'SUSPENDED', value: 'SUSPENDED' },
  ];

function chipClassName(active: boolean): string {
  return `rounded-full brutal-border px-3.5 py-1.5 font-display text-xs font-bold uppercase tracking-wide shadow-brutal-sm transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
    active
      ? 'bg-crema-gold text-espresso-ink'
      : 'bg-white text-espresso-ink hover:bg-cream-bg'
  }`;
}

/**
 * Filtro por estado del listado: Todas / DRAFT / ACTIVE / SUSPENDED.
 * Chips blancos apagados, Crema Gold encendidos.
 */
export const CoffeeShopStatusFilterChips: React.FC<
  CoffeeShopStatusFilterChipsProps
> = ({ status, onStatusChange }) => (
  <div
    className="flex flex-wrap items-center gap-2"
    role="group"
    aria-label="Filtrar por estado de la cafetería"
  >
    <span className="font-display text-[11px] font-bold uppercase tracking-[0.06em] text-espresso-ink/70">
      Estado
    </span>
    {STATUS_OPTIONS.map((option) => {
      const active = status === option.value;
      return (
        <button
          key={option.label}
          type="button"
          aria-pressed={active}
          onClick={() => onStatusChange(option.value)}
          className={chipClassName(active)}
        >
          {option.label}
        </button>
      );
    })}
  </div>
);
