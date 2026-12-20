'use client';

import React from 'react';
import { Ban, Check, List, Pencil } from 'lucide-react';
import type { CoffeeShopStatus } from '../../../types/coffee-shops';

export interface CoffeeShopStatusFilterChipsProps {
  status: CoffeeShopStatus | null;
  onStatusChange: (status: CoffeeShopStatus | null) => void;
}

const STATUS_OPTIONS: Array<{
  label: string;
  value: CoffeeShopStatus | null;
  icon: React.ElementType;
}> = [
  { label: 'Todas', value: null, icon: List },
  { label: 'Activas', value: 'ACTIVE', icon: Check },
  { label: 'Borrador', value: 'DRAFT', icon: Pencil },
  { label: 'Suspendidas', value: 'SUSPENDED', icon: Ban },
];

function chipClassName(active: boolean): string {
  return `inline-flex items-center gap-1.5 rounded-full brutal-border px-3.5 py-1.5 font-display text-xs font-bold uppercase tracking-wide shadow-brutal-sm transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-crema-gold ${
    active
      ? 'bg-crema-gold text-espresso-ink'
      : 'bg-white text-espresso-ink hover:bg-cream-bg'
  }`;
}

/**
 * Filtro por estado del listado: Todas / Activas / Borrador / Suspendidas.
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
    {STATUS_OPTIONS.map((option) => {
      const active = status === option.value;
      const Icon = option.icon;
      return (
        <button
          key={option.label}
          type="button"
          aria-pressed={active}
          onClick={() => onStatusChange(option.value)}
          className={chipClassName(active)}
        >
          <Icon size={11} strokeWidth={2.5} aria-hidden="true" />
          {option.label}
        </button>
      );
    })}
  </div>
);
