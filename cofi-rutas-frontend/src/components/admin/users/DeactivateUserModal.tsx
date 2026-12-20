'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import type { UserRow } from '../../../types/users';
import { usersErrorMessage } from '../../../services/users.service';

export interface DeactivateUserModalProps {
  isOpen: boolean;
  user: UserRow | null;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

/**
 * Confirmación de baja (DESIGN.md, "Modals & Forms").
 *
 * Desactivar no borra la fila: el usuario queda `isActive = false` y se puede
 * reactivar después. La acción destructiva usa el estilo Accent (terracotta),
 * no el primario, para que no se confunda con "Guardar".
 */
export function DeactivateUserModal({
  isOpen,
  user,
  onClose,
  onConfirm,
}: DeactivateUserModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        setError(null);
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, submitting]);

  if (!isOpen || !user) return null;

  const handleDismiss = () => {
    if (submitting) return;
    // Cerrar limpia el motivo del fallo: la próxima apertura arranca sin él.
    setError(null);
    onClose();
  };

  const handleConfirm = async () => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm();
    } catch (requestError) {
      // La baja pedida no cambió nada: el modal sigue abierto con el motivo.
      setError(usersErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center overflow-y-auto bg-espresso-ink/40 p-4 sm:items-center"
      onClick={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          handleDismiss();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="deactivate-user-title"
        className="w-full max-w-[520px] rounded-lg brutal-border bg-white p-5 shadow-brutal-lg sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-display text-[11px] font-bold uppercase tracking-[0.06em] text-deep-mocha">
              Confirmá la baja
            </p>
            <h2
              id="deactivate-user-title"
              className="mt-1 font-display text-xl font-black uppercase leading-none tracking-tight text-espresso-ink"
            >
              Desactivar usuario
            </h2>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            disabled={submitting}
            aria-label="Cerrar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-espresso-ink bg-white text-espresso-ink shadow-brutal-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-40"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 flex items-start gap-3">
          <AlertTriangle
            size={20}
            className="mt-0.5 shrink-0 text-terracotta"
            aria-hidden="true"
          />
          <p className="font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink">
            <span className="font-semibold">{user.fullName}</span> deja de
            poder entrar a la app y al panel, pero{' '}
            <span className="font-semibold">la cuenta no se borra</span>: sigue
            en la lista y podés reactivarla cuando quieras.
          </p>
        </div>

        <p className="mt-2 pl-8 font-[family-name:var(--font-dm-sans)] text-xs text-deep-mocha/70">
          {user.email}
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border-2 bg-[#FFDAD6] px-3 py-2 font-[family-name:var(--font-dm-sans)] text-xs font-semibold text-[#93000A]"
            style={{ borderColor: '#BA1A1A' }}
          >
            {error}
          </div>
        )}

        <div className="mt-5 flex flex-col-reverse gap-3 border-t-2 border-dashed border-espresso-ink/40 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={handleDismiss}
            disabled={submitting}
            className="rounded-lg brutal-border bg-white px-4 py-2.5 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className={`rounded-lg brutal-border bg-terracotta px-4 py-2.5 font-display text-xs font-bold uppercase text-white shadow-brutal-sm transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
              submitting
                ? 'translate-x-[2px] translate-y-[2px] shadow-none'
                : 'active:translate-x-[2px] active:translate-y-[2px] active:shadow-none'
            }`}
          >
            {submitting ? 'Desactivando…' : 'Desactivar'}
          </button>
        </div>
      </div>
    </div>
  );
}
