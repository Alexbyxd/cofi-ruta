'use client';

import React from 'react';
import type { UserRole } from '@/types/users';

export interface UserFilterChipsProps {
  role: UserRole | null;
  isActive: boolean | null;
  onRoleChange: (role: UserRole | null) => void;
  onActiveChange: (isActive: boolean | null) => void;
}

const ROLE_OPTIONS: Array<{ label: string; value: UserRole | null }> = [
  { label: 'Todos', value: null },
  { label: 'USER', value: 'USER' },
  { label: 'SUPERADMIN', value: 'SUPERADMIN' },
];

const STATE_OPTIONS: Array<{ label: string; value: boolean | null }> = [
  { label: 'Todos', value: null },
  { label: 'Activos', value: true },
  { label: 'Inactivos', value: false },
];

function chipClassName(active: boolean): string {
  return `rounded-full brutal-border px-3.5 py-1.5 font-display text-xs font-bold uppercase tracking-wide shadow-brutal-sm transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
    active
      ? 'bg-crema-gold text-espresso-ink'
      : 'bg-white text-espresso-ink hover:bg-cream-bg'
  }`;
}

/**
 * Filtros de rol de cuenta y estado de activación (S2).
 * Chips blancos apagados, Crema Gold encendidos.
 */
export const UserFilterChips: React.FC<UserFilterChipsProps> = ({
  role,
  isActive,
  onRoleChange,
  onActiveChange,
}) => (
  <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
    <div
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label="Filtrar por rol de cuenta"
    >
      <span className="font-display text-[11px] font-bold uppercase tracking-[0.06em] text-espresso-ink/70">
        Rol
      </span>
      {ROLE_OPTIONS.map((option) => {
        const active = role === option.value;
        return (
          <button
            key={option.label}
            type="button"
            aria-pressed={active}
            onClick={() => onRoleChange(option.value)}
            className={chipClassName(active)}
          >
            {option.label}
          </button>
        );
      })}
    </div>

    <div
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label="Filtrar por estado de cuenta"
    >
      <span className="font-display text-[11px] font-bold uppercase tracking-[0.06em] text-espresso-ink/70">
        Estado
      </span>
      {STATE_OPTIONS.map((option) => {
        const active = isActive === option.value;
        return (
          <button
            key={option.label}
            type="button"
            aria-pressed={active}
            onClick={() => onActiveChange(option.value)}
            className={chipClassName(active)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  </div>
);
