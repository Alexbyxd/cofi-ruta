'use client';

import React from 'react';

export interface UserStateChipProps {
  isActive: boolean;
}

/**
 * Chip de estado de la cuenta: activo en Leaf Green con texto blanco,
 * inactivo en el gris crema con tinta al 60%.
 */
export const UserStateChip: React.FC<UserStateChipProps> = ({ isActive }) => (
  <span
    className={`inline-flex items-center rounded-full border-2 border-espresso-ink px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide shadow-brutal-sm ${
      isActive
        ? 'bg-leaf-green text-white'
        : 'bg-[#F3EDE5] text-espresso-ink/60'
    }`}
  >
    {isActive ? 'Activo' : 'Inactivo'}
  </span>
);
