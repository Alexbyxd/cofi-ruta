'use client';

import React from 'react';
import { Shield, User } from 'lucide-react';
import type { UserRole } from '@/types/users';

export interface UserRoleChipProps {
  role: UserRole;
}

/**
 * Chip de rol de cuenta (S3: sólo USER / SUPERADMIN).
 * SUPERADMIN toma Crema Gold; USER queda blanco sobre el borde y sombra de 2px.
 */
export const UserRoleChip: React.FC<UserRoleChipProps> = ({ role }) => {
  const isSuperadmin = role === 'SUPERADMIN';
  const Icon = isSuperadmin ? Shield : User;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border-2 border-espresso-ink px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide shadow-brutal-sm ${
        isSuperadmin
          ? 'bg-crema-gold text-espresso-ink'
          : 'bg-white text-espresso-ink'
      }`}
    >
      <Icon size={12} strokeWidth={2.5} aria-hidden="true" />
      {role}
    </span>
  );
};
