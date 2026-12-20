'use client';

import React, { useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import {
  createStaffPayloadSchema,
  type AssignableMerchantRole,
  type CreateStaffPayload,
  type MerchantRole,
  type StaffMemberRow,
  type UpdateStaffPayload,
} from '../../../types/coffee-shops';
import {
  CoffeeShopsApiError,
  coffeeShopsErrorMessage,
} from '../../../services/coffee-shops.service';
import { RemoveStaffModal } from './RemoveStaffModal';

export interface CoffeeShopStaffSectionProps {
  staff: StaffMemberRow[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onAdd: (payload: CreateStaffPayload) => Promise<void>;
  onChangeRole: (userId: string, payload: UpdateStaffPayload) => Promise<void>;
  onRemove: (userId: string) => Promise<void>;
}

type FieldErrors = Partial<Record<'email' | 'role', string>>;

const FRAME_CLASS =
  'bg-white rounded-lg brutal-border shadow-brutal overflow-hidden';
const HEADER_CLASS =
  'bg-crema-gold border-b-[3px] border-espresso-ink px-4 py-3 font-display text-xs font-bold uppercase tracking-[0.02em] text-espresso-ink';
const LABEL_CLASS =
  'font-display text-[11px] font-bold uppercase tracking-[0.06em] text-espresso-ink';
const INPUT_CLASS =
  'brutal-input w-full px-3 py-2.5 font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink placeholder:text-espresso-ink/50';
const ACTION_BUTTON_CLASS =
  'w-8 h-8 rounded-lg border-2 border-espresso-ink shadow-brutal-sm bg-white text-espresso-ink flex items-center justify-center transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-40 disabled:cursor-not-allowed disabled:active:translate-x-0 disabled:active:translate-y-0';

const ROLE_CLASS: Record<MerchantRole, string> = {
  OWNER: 'bg-crema-gold text-espresso-ink',
  MANAGER: 'bg-white text-espresso-ink',
  STAFF: 'bg-[#F3EDE5] text-espresso-ink/70',
};

const ASSIGNABLE_ROLES: AssignableMerchantRole[] = ['MANAGER', 'STAFF'];

function invalidStyle(hasError: boolean): React.CSSProperties | undefined {
  return hasError
    ? { borderColor: '#BA1A1A', boxShadow: '2px 2px 0px 0px #BA1A1A' }
    : undefined;
}

/**
 * Staff de la cafetería dentro de la ficha (S3).
 *
 * Consume `GET/POST/PATCH/DELETE /api/v1/merchants/:coffeeShopId/staff`. El
 * alta es por email de una cuenta existente y el rol asignable es `MANAGER` o
 * `STAFF`: `OWNER` no se asigna desde acá (`400 MERCHANT_ROLE_NOT_ASSIGNABLE`),
 * por eso las filas OWNER muestran el rol sin selector. Los códigos del backend
 * (`LAST_OWNER_PROTECTED`, `MERCHANT_STAFF_ALREADY_EXISTS`, `USER_NOT_FOUND`)
 * se imprimen con su mensaje en español, sin cerrar el modal ni perder el
 * estado de la lista.
 */
export const CoffeeShopStaffSection: React.FC<CoffeeShopStaffSectionProps> = ({
  staff,
  isLoading,
  error,
  onRetry,
  onAdd,
  onChangeRole,
  onRemove,
}) => {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AssignableMerchantRole>('STAFF');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [adding, setAdding] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [changingUserId, setChangingUserId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<StaffMemberRow | null>(null);

  const handleAdd = async (event: React.FormEvent) => {
    event.preventDefault();
    setActionError(null);
    setFieldErrors({});

    const parsed = createStaffPayloadSchema.safeParse({ email, role });
    if (!parsed.success) {
      setFieldErrors(
        parsed.error.issues.reduce<FieldErrors>((accumulator, issue) => {
          const field = String(issue.path[0] ?? '');
          if ((field === 'email' || field === 'role') && !accumulator[field]) {
            accumulator[field] = issue.message;
          }
          return accumulator;
        }, {}),
      );
      return;
    }

    setAdding(true);
    try {
      await onAdd(parsed.data);
      setEmail('');
    } catch (requestError) {
      setActionError(coffeeShopsErrorMessage(requestError));
      if (requestError instanceof CoffeeShopsApiError) {
        setFieldErrors(requestError.fieldErrors as FieldErrors);
      }
    } finally {
      setAdding(false);
    }
  };

  const handleRoleChange = async (
    member: StaffMemberRow,
    nextRole: AssignableMerchantRole,
  ) => {
    if (nextRole === member.role || changingUserId) return;
    setActionError(null);
    setChangingUserId(member.userId);
    try {
      await onChangeRole(member.userId, { role: nextRole });
    } catch (requestError) {
      setActionError(coffeeShopsErrorMessage(requestError));
    } finally {
      setChangingUserId(null);
    }
  };

  const handleRemoveConfirm = async () => {
    if (!removeTarget) return;
    await onRemove(removeTarget.userId);
    setRemoveTarget(null);
  };

  return (
    <div className="flex flex-col gap-3">
      <section aria-label="Staff de la cafetería" className={FRAME_CLASS}>
        <div className={HEADER_CLASS}>
          <div className="flex items-center justify-between gap-2">
            <span>Staff</span>
            <span className="font-[family-name:var(--font-dm-sans)] text-xs font-semibold normal-case tracking-normal text-espresso-ink/70">
              {isLoading
                ? 'Cargando staff…'
                : `${staff.length} ${staff.length === 1 ? 'cuenta' : 'cuentas'}`}
            </span>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                data-skeleton-row="true"
                className="h-12 animate-pulse rounded-lg border-2 border-espresso-ink/20 bg-[#F3EDE5]"
              />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg border-2 border-espresso-ink bg-[#FFDAD6] shadow-brutal-sm">
              <AlertTriangle
                size={24}
                strokeWidth={2.5}
                className="text-espresso-ink"
                aria-hidden="true"
              />
            </div>
            <h3 className="font-display text-base font-black uppercase tracking-tight text-espresso-ink">
              No se pudo cargar el staff
            </h3>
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
        ) : (
          <>
            <form
              onSubmit={handleAdd}
              aria-label="Agregar al staff por email"
              className="flex flex-col gap-3 border-b-2 border-espresso-ink p-4 sm:flex-row sm:items-end"
              noValidate
            >
              <div className="flex-1">
                <label htmlFor="staff-email" className={LABEL_CLASS}>
                  Correo del usuario
                </label>
                <input
                  id="staff-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="off"
                  placeholder="persona@cofi.bo"
                  aria-invalid={Boolean(fieldErrors.email)}
                  style={invalidStyle(Boolean(fieldErrors.email))}
                  className={`${INPUT_CLASS} mt-1`}
                />
                {fieldErrors.email && (
                  <p className="mt-1 font-[family-name:var(--font-dm-sans)] text-xs text-[#BA1A1A]">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div className="sm:w-40">
                <label htmlFor="staff-add-role" className={LABEL_CLASS}>
                  Rol
                </label>
                <select
                  id="staff-add-role"
                  value={role}
                  onChange={(event) =>
                    setRole(event.target.value as AssignableMerchantRole)
                  }
                  aria-invalid={Boolean(fieldErrors.role)}
                  style={invalidStyle(Boolean(fieldErrors.role))}
                  className={`${INPUT_CLASS} mt-1`}
                >
                  {ASSIGNABLE_ROLES.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                {fieldErrors.role && (
                  <p className="mt-1 font-[family-name:var(--font-dm-sans)] text-xs text-[#BA1A1A]">
                    {fieldErrors.role}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={adding}
                className={`rounded-lg brutal-border bg-crema-gold px-4 py-2.5 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                  adding
                    ? 'translate-x-[2px] translate-y-[2px] shadow-none'
                    : 'hover:bg-gold-light active:translate-x-[2px] active:translate-y-[2px] active:shadow-none'
                }`}
              >
                {adding ? 'Agregando…' : 'Agregar al staff'}
              </button>
            </form>

            {actionError && (
              <div
                role="alert"
                className="border-b-2 border-espresso-ink bg-[#FFDAD6] px-4 py-2 font-[family-name:var(--font-dm-sans)] text-xs font-semibold text-[#93000A]"
              >
                {actionError}
              </div>
            )}

            {staff.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
                <h3 className="font-display text-base font-black uppercase tracking-tight text-espresso-ink">
                  Sin staff asignado
                </h3>
                <p className="mt-1 max-w-md font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink/70">
                  Agregá una cuenta existente por su correo para darle acceso a
                  esta cafetería.
                </p>
              </div>
            ) : (
              <ul className="divide-y-2 divide-espresso-ink">
                {staff.map((member) => {
                  const canChangeRole = member.role !== 'OWNER';

                  return (
                    <li
                      key={member.id}
                      className="flex flex-col gap-3 bg-white p-4 transition-colors hover:bg-[#FFF8F0] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-[family-name:var(--font-dm-sans)] text-sm font-bold text-espresso-ink">
                            {member.user.fullName}
                          </span>
                          {!canChangeRole && (
                            <span
                              className={`inline-flex items-center rounded-full border-2 border-espresso-ink px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide shadow-brutal-sm ${ROLE_CLASS[member.role]}`}
                            >
                              {member.role}
                            </span>
                          )}
                        </div>
                        <p className="font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink/70">
                          {member.user.email}
                        </p>
                        {!canChangeRole && (
                          <p className="mt-1 font-[family-name:var(--font-dm-sans)] text-xs text-espresso-ink/60">
                            La propiedad no se cambia desde acá.
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-3 sm:justify-end">
                        {canChangeRole ? (
                          <select
                            aria-label={`Rol de ${member.user.fullName}`}
                            value={member.role}
                            disabled={changingUserId === member.userId}
                            onChange={(event) =>
                              void handleRoleChange(
                                member,
                                event.target
                                  .value as AssignableMerchantRole,
                              )
                            }
                            className="brutal-input px-3 py-2 font-[family-name:var(--font-dm-sans)] text-xs font-bold uppercase text-espresso-ink disabled:opacity-50"
                          >
                            {ASSIGNABLE_ROLES.map((option) => (
                              <option key={option} value={option}>
                                {option}
                              </option>
                            ))}
                          </select>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => setRemoveTarget(member)}
                          aria-label={`Quitar a ${member.user.fullName}`}
                          title="Quitar del staff"
                          className={ACTION_BUTTON_CLASS}
                        >
                          <Trash2 size={15} strokeWidth={2.5} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </section>

      <RemoveStaffModal
        key={removeTarget?.id ?? 'no-remove-target'}
        isOpen={removeTarget !== null}
        member={removeTarget}
        onClose={() => {
          if (removeTarget) setRemoveTarget(null);
        }}
        onConfirm={handleRemoveConfirm}
      />
    </div>
  );
};
