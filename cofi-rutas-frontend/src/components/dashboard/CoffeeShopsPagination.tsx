'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface CoffeeShopsPaginationProps {
  page: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
}

const PAGE_BUTTON_CLASS =
  'w-8 h-8 rounded-lg border-2 border-espresso-ink bg-white text-espresso-ink shadow-brutal-sm flex items-center justify-center transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-40 disabled:cursor-not-allowed disabled:active:translate-x-0 disabled:active:translate-y-0';

/**
 * Paginación del listado: dos botones de 32px flanqueando el conteo
 * `1–20 de 43` en Space Grotesk 700 / 12px.
 */
export const CoffeeShopsPagination: React.FC<CoffeeShopsPaginationProps> = ({
  page,
  limit,
  total,
  onPageChange,
}) => {
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = total === 0 ? 0 : Math.min(total, page * limit);
  const canGoPrev = page > 1 && total > 0;
  const canGoNext = page * limit < total;

  return (
    <nav
      aria-label="Paginación de cafeterías"
      className="flex items-center justify-center gap-3 sm:justify-end"
    >
      <button
        type="button"
        aria-label="Página anterior"
        disabled={!canGoPrev}
        onClick={() => onPageChange(page - 1)}
        className={PAGE_BUTTON_CLASS}
      >
        <ChevronLeft size={16} strokeWidth={2.5} aria-hidden="true" />
      </button>
      <span className="font-display text-xs font-bold uppercase tracking-[0.02em] text-espresso-ink">
        {from}–{to} de {total}
      </span>
      <button
        type="button"
        aria-label="Página siguiente"
        disabled={!canGoNext}
        onClick={() => onPageChange(page + 1)}
        className={PAGE_BUTTON_CLASS}
      >
        <ChevronRight size={16} strokeWidth={2.5} aria-hidden="true" />
      </button>
    </nav>
  );
};
