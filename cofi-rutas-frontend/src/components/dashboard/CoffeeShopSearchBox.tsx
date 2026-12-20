'use client';

import React from 'react';
import { Search, X } from 'lucide-react';

export interface CoffeeShopSearchBoxProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

/**
 * Buscador del listado de cafeterías: input con icono `Search` a la izquierda,
 * borde de 3px y sombra dura, ancho completo también en mobile.
 */
export const CoffeeShopSearchBox: React.FC<CoffeeShopSearchBoxProps> = ({
  value,
  onChange,
  placeholder = 'Buscar por nombre, dirección o barrio…',
}) => (
  <div className="relative w-full">
    <Search
      size={18}
      strokeWidth={2.5}
      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-espresso-ink/70"
      aria-hidden="true"
    />
    <input
      id="coffee-shops-search"
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      aria-label="Buscar cafeterías"
      className="brutal-input w-full py-2.5 pl-10 pr-10 font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink placeholder:text-espresso-ink/50"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="Limpiar búsqueda"
        className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md border-2 border-espresso-ink bg-white text-espresso-ink shadow-brutal-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
      >
        <X size={14} strokeWidth={2.5} aria-hidden="true" />
      </button>
    )}
  </div>
);
