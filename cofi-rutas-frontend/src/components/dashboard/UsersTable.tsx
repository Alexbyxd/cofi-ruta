'use client';

import React from 'react';
import {
  AlertTriangle,
  Pencil,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react';
import type { UserRow } from '@/types/users';
import { UserRoleChip } from './UserRoleChip';
import { UserStateChip } from './UserStateChip';

export interface UsersTableProps {
  users: UserRow[];
  isLoading: boolean;
  error: string | null;
  onRetry?: () => void;
  onCreate?: () => void;
  onEdit?: (user: UserRow) => void;
  onDeactivate?: (user: UserRow) => void;
  deactivatingId?: string | null;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
}

const FRAME_CLASS = 'bg-white rounded-lg brutal-border shadow-brutal overflow-hidden';
const HEADER_CLASS =
  'bg-crema-gold border-b-[3px] border-espresso-ink px-4 py-3 font-display text-xs font-bold uppercase tracking-[0.02em] text-espresso-ink';
const ACTION_BUTTON_CLASS =
  'w-8 h-8 rounded-lg border-2 border-espresso-ink shadow-brutal-sm bg-white text-espresso-ink flex items-center justify-center transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-40 disabled:cursor-not-allowed disabled:active:translate-x-0 disabled:active:translate-y-0';

function formatCreatedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat('es-BO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function RowActions({
  user,
  onEdit,
  onDeactivate,
  deactivatingId,
}: {
  user: UserRow;
  onEdit?: (user: UserRow) => void;
  onDeactivate?: (user: UserRow) => void;
  deactivatingId?: string | null;
}) {
  const deactivateDisabled =
    !user.isActive || deactivatingId === user.id || !onDeactivate;

  return (
    <div className="flex items-center justify-end gap-2">
      <button
        type="button"
        onClick={() => onEdit?.(user)}
        aria-label={`Editar a ${user.fullName}`}
        title="Editar usuario"
        className={ACTION_BUTTON_CLASS}
      >
        <Pencil size={15} strokeWidth={2.5} aria-hidden="true" />
      </button>
      <button
        type="button"
        disabled={deactivateDisabled}
        onClick={() => onDeactivate?.(user)}
        aria-label={`Desactivar a ${user.fullName}`}
        title={
          user.isActive ? 'Desactivar usuario' : 'El usuario ya está inactivo'
        }
        className={ACTION_BUTTON_CLASS}
      >
        <UserX size={15} strokeWidth={2.5} aria-hidden="true" />
      </button>
    </div>
  );
}

export const UsersTable: React.FC<UsersTableProps> = ({
  users,
  isLoading,
  error,
  onRetry,
  onCreate,
  onEdit,
  onDeactivate,
  deactivatingId,
  emptyActionLabel = 'Crear usuario',
  onEmptyAction,
}) => {
  if (isLoading) {
    return (
      <section
        aria-label="Usuarios"
        aria-busy="true"
        className={FRAME_CLASS}
      >
        <div className={HEADER_CLASS}>
          <div className="flex items-center justify-between gap-2">
            <span>Listado de usuarios</span>
            <span className="font-[family-name:var(--font-dm-sans)] text-xs font-semibold normal-case tracking-normal text-espresso-ink/70">
              Cargando usuarios…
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
      <section aria-label="Usuarios" className={FRAME_CLASS}>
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

  if (users.length === 0) {
    const emptyAction = onEmptyAction ?? onCreate;

    return (
      <section aria-label="Usuarios" className={FRAME_CLASS}>
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg border-2 border-espresso-ink bg-crema-gold shadow-brutal-sm">
            <Users
              size={24}
              strokeWidth={2.5}
              className="text-espresso-ink"
              aria-hidden="true"
            />
          </div>
          <h2 className="font-display text-lg font-black uppercase tracking-tight text-espresso-ink">
            Sin usuarios
          </h2>
          <p className="mt-1 max-w-md font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink/70">
            No hay cuentas que coincidan con la búsqueda o los filtros
            actuales.
          </p>
          {emptyAction && (
            <button
              type="button"
              onClick={emptyAction}
              className="mt-4 inline-flex items-center gap-2 rounded-lg brutal-border bg-white px-4 py-2 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              <UserPlus size={15} strokeWidth={2.5} aria-hidden="true" />
              {emptyActionLabel}
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Usuarios" className={FRAME_CLASS}>
      {/* Desktop table */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full border-collapse text-left">
          <thead className="bg-crema-gold">
            <tr className="border-b-[3px] border-espresso-ink">
              <th className="px-4 py-3 font-display text-xs font-bold uppercase tracking-[0.02em] text-espresso-ink">
                Usuario
              </th>
              <th className="px-4 py-3 font-display text-xs font-bold uppercase tracking-[0.02em] text-espresso-ink">
                Rol
              </th>
              <th className="px-4 py-3 font-display text-xs font-bold uppercase tracking-[0.02em] text-espresso-ink">
                Estado
              </th>
              <th className="px-4 py-3 font-display text-xs font-bold uppercase tracking-[0.02em] text-espresso-ink">
                Alta
              </th>
              <th className="px-4 py-3 text-right font-display text-xs font-bold uppercase tracking-[0.02em] text-espresso-ink">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr
                key={user.id}
                className="border-b-2 border-espresso-ink bg-white transition-colors last:border-b-0 hover:bg-[#FFF8F0]"
              >
                <td className="px-4 py-3">
                  <div className="font-[family-name:var(--font-dm-sans)] text-sm font-bold text-espresso-ink">
                    {user.fullName}
                  </div>
                  <div className="font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink/70">
                    {user.email}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <UserRoleChip role={user.role} />
                </td>
                <td className="px-4 py-3">
                  <UserStateChip isActive={user.isActive} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink/70">
                  {formatCreatedAt(user.createdAt)}
                </td>
                <td className="px-4 py-3">
                  <RowActions
                    user={user}
                    onEdit={onEdit}
                    onDeactivate={onDeactivate}
                    deactivatingId={deactivatingId}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile stacked cards */}
      <div className="divide-y-2 divide-espresso-ink sm:hidden">
        {users.map((user) => (
          <article key={user.id} className="space-y-3 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate font-[family-name:var(--font-dm-sans)] text-sm font-bold text-espresso-ink">
                  {user.fullName}
                </h3>
                <p className="truncate font-[family-name:var(--font-dm-sans)] text-xs text-espresso-ink/70">
                  {user.email}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <UserRoleChip role={user.role} />
                <UserStateChip isActive={user.isActive} />
              </div>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-[family-name:var(--font-dm-sans)] text-xs text-espresso-ink/70">
                Alta: {formatCreatedAt(user.createdAt)}
              </span>
              <RowActions
                user={user}
                onEdit={onEdit}
                onDeactivate={onDeactivate}
                deactivatingId={deactivatingId}
              />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
