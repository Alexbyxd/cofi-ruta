'use client';

import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  createUserPayloadSchema,
  updateUserPayloadSchema,
  type CreateUserPayload,
  type UpdateUserPayload,
  type UserRole,
  type UserRow,
} from '@/types/users';
import {
  UsersApiError,
  usersErrorMessage,
} from '@/services/users.service';

export interface UserFormModalProps {
  isOpen: boolean;
  user: UserRow | null;
  onClose: () => void;
  onCreate: (payload: CreateUserPayload) => Promise<void>;
  onUpdate: (id: string, payload: UpdateUserPayload) => Promise<void>;
}

type FieldErrors = Partial<
  Record<'email' | 'fullName' | 'role' | 'password' | 'isActive', string>
>;

const LABEL_CLASS =
  'font-display text-[11px] font-bold uppercase tracking-[0.06em] text-espresso-ink';
const INPUT_CLASS =
  'brutal-input w-full px-3 py-2.5 font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink placeholder:text-espresso-ink/50';

function invalidStyle(hasError: boolean): React.CSSProperties | undefined {
  return hasError
    ? { borderColor: '#BA1A1A', boxShadow: '2px 2px 0px 0px #BA1A1A' }
    : undefined;
}

function FieldMessage({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1 font-[family-name:var(--font-dm-sans)] text-xs text-[#BA1A1A]">
      {message}
    </p>
  );
}

function issuesToFieldErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>,
): FieldErrors {
  return issues.reduce<FieldErrors>((accumulator, issue) => {
    const field = String(issue.path[0] ?? '');
    if (
      (field === 'email' ||
        field === 'fullName' ||
        field === 'role' ||
        field === 'password' ||
        field === 'isActive') &&
      !accumulator[field]
    ) {
      accumulator[field] = issue.message;
    }
    return accumulator;
  }, {});
}

/**
 * Modal de alta y edición de usuarios (DESIGN.md, "Modals & Forms").
 *
 * - Alta: email + nombre + rol + contraseña inicial (S4).
 * - Edición: nombre + rol + estado; el email no se edita desde el panel (S2).
 * - El backend es la autoridad final: un `400` de campo marca el input y un
 *   error de dominio se imprime arriba del footer sin cerrar el modal.
 */
export const UserFormModal: React.FC<UserFormModalProps> = ({
  isOpen,
  user,
  onClose,
  onCreate,
  onUpdate,
}) => {
  const isEditing = user !== null;
  const [email, setEmail] = useState(user?.email ?? '');
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [role, setRole] = useState<UserRole>(user?.role ?? 'USER');
  const [password, setPassword] = useState('');
  const [isActive, setIsActive] = useState(user?.isActive ?? true);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, submitting]);

  if (!isOpen) return null;

  const applyRequestError = (error: unknown) => {
    setSubmitError(usersErrorMessage(error));
    if (error instanceof UsersApiError) {
      setFieldErrors(error.fieldErrors as FieldErrors);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    setFieldErrors({});

    if (isEditing && user) {
      const parsed = updateUserPayloadSchema.safeParse({
        fullName,
        role,
        isActive,
      });
      if (!parsed.success) {
        setFieldErrors(issuesToFieldErrors(parsed.error.issues));
        return;
      }

      setSubmitting(true);
      try {
        await onUpdate(user.id, parsed.data);
        setSubmitting(false);
        onClose();
      } catch (error) {
        setSubmitting(false);
        applyRequestError(error);
      }
      return;
    }

    const parsed = createUserPayloadSchema.safeParse({
      email,
      fullName,
      role,
      password,
    });
    if (!parsed.success) {
      setFieldErrors(issuesToFieldErrors(parsed.error.issues));
      return;
    }

    setSubmitting(true);
    try {
      await onCreate(parsed.data);
      setSubmitting(false);
      onClose();
    } catch (error) {
      setSubmitting(false);
      applyRequestError(error);
    }
  };

  const primaryLabel = isEditing ? 'Guardar cambios' : 'Crear usuario';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center overflow-y-auto bg-espresso-ink/40 p-4 sm:items-center"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-modal-title"
        className="w-full max-w-[520px] rounded-lg brutal-border bg-white p-5 shadow-brutal-lg sm:p-6"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="font-display text-[11px] font-bold uppercase tracking-[0.06em] text-deep-mocha">
              {isEditing ? 'Cuenta existente' : 'Nueva cuenta'}
            </p>
            <h2
              id="user-modal-title"
              className="mt-1 font-display text-xl font-black uppercase leading-none tracking-tight text-espresso-ink"
            >
              {isEditing ? 'Editar usuario' : 'Crear usuario'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Cerrar modal"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-espresso-ink bg-white text-espresso-ink shadow-brutal-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-40"
          >
            <X size={16} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="user-email" className={LABEL_CLASS}>
              Correo electrónico
            </label>
            <input
              id="user-email"
              type="email"
              value={isEditing && user ? user.email : email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={isEditing}
              autoComplete="off"
              placeholder="nombre@cofi.bo"
              aria-invalid={Boolean(fieldErrors.email)}
              style={invalidStyle(Boolean(fieldErrors.email))}
              className={`${INPUT_CLASS} mt-1 ${
                isEditing ? 'cursor-not-allowed bg-[#F3EDE5]' : ''
              }`}
            />
            {isEditing && (
              <p className="mt-1 font-[family-name:var(--font-dm-sans)] text-xs text-espresso-ink/60">
                El correo no se edita desde el panel.
              </p>
            )}
            <FieldMessage message={fieldErrors.email} />
          </div>

          <div>
            <label htmlFor="user-full-name" className={LABEL_CLASS}>
              Nombre completo
            </label>
            <input
              id="user-full-name"
              type="text"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              autoComplete="off"
              placeholder="Ana Quispe"
              aria-invalid={Boolean(fieldErrors.fullName)}
              style={invalidStyle(Boolean(fieldErrors.fullName))}
              className={`${INPUT_CLASS} mt-1`}
            />
            <FieldMessage message={fieldErrors.fullName} />
          </div>

          <div>
            <label htmlFor="user-role" className={LABEL_CLASS}>
              Rol de cuenta
            </label>
            <select
              id="user-role"
              value={role}
              onChange={(event) => setRole(event.target.value as UserRole)}
              aria-invalid={Boolean(fieldErrors.role)}
              style={invalidStyle(Boolean(fieldErrors.role))}
              className={`${INPUT_CLASS} mt-1`}
            >
              <option value="USER">USER</option>
              <option value="SUPERADMIN">SUPERADMIN</option>
            </select>
            <FieldMessage message={fieldErrors.role} />
          </div>

          {!isEditing && (
            <div>
              <label htmlFor="user-password" className={LABEL_CLASS}>
                Contraseña inicial
              </label>
              <input
                id="user-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                placeholder="Mínimo 8 caracteres"
                aria-invalid={Boolean(fieldErrors.password)}
                style={invalidStyle(Boolean(fieldErrors.password))}
                className={`${INPUT_CLASS} mt-1`}
              />
              <FieldMessage message={fieldErrors.password} />
            </div>
          )}

          {isEditing && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={isActive}
                aria-label="Cuenta activa"
                onClick={() => setIsActive((value) => !value)}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded border-[3px] border-espresso-ink bg-white"
                style={isActive ? { backgroundColor: '#E59840' } : undefined}
              >
                {isActive && (
                  <Check
                    size={15}
                    strokeWidth={3.5}
                    className="text-espresso-ink"
                    aria-hidden="true"
                  />
                )}
              </button>
              <button
                type="button"
                onClick={() => setIsActive((value) => !value)}
                className="text-left font-[family-name:var(--font-dm-sans)] text-sm font-medium text-espresso-ink"
              >
                Cuenta activa
                <span className="block text-xs text-espresso-ink/60">
                  Desactivar conserva la cuenta y le quita el acceso.
                </span>
              </button>
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="rounded-lg border-2 bg-[#FFDAD6] px-3 py-2 font-[family-name:var(--font-dm-sans)] text-xs font-semibold text-[#93000A]"
              style={{ borderColor: '#BA1A1A' }}
            >
              {submitError}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t-2 border-dashed border-espresso-ink/40 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg brutal-border bg-white px-4 py-2.5 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`rounded-lg brutal-border bg-crema-gold px-4 py-2.5 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                submitting
                  ? 'translate-x-[2px] translate-y-[2px] shadow-none'
                  : 'hover:bg-gold-light active:translate-x-[2px] active:translate-y-[2px] active:shadow-none'
              }`}
            >
              {submitting ? 'Guardando…' : primaryLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
