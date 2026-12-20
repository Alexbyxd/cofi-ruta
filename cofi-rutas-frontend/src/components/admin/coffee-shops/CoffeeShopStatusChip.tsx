'use client';

import React from 'react';
import type { CoffeeShopStatus } from '../../../types/coffee-shops';
import { coffeeShopStatusLabels } from '../../../types/coffee-shops';

export interface CoffeeShopStatusChipProps {
  status: CoffeeShopStatus;
}

/**
 * Chip de estado de una cafetería. Activa en Leaf Green con texto blanco;
 * borrador en blanco; suspendida en el gris crema con tinta al 60%. Todos con
 * borde de 2px y sombra dura de 2px.
 */
const STATUS_CLASS: Record<CoffeeShopStatus, string> = {
  DRAFT: 'bg-white text-espresso-ink',
  ACTIVE: 'bg-leaf-green text-white',
  SUSPENDED: 'bg-[#F3EDE5] text-espresso-ink/60',
};

export const CoffeeShopStatusChip: React.FC<CoffeeShopStatusChipProps> = ({
  status,
}) => (
  <span
    className={`inline-flex items-center rounded-full border-2 border-espresso-ink px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide shadow-brutal-sm ${STATUS_CLASS[status]}`}
  >
    {coffeeShopStatusLabels[status]}
  </span>
);
