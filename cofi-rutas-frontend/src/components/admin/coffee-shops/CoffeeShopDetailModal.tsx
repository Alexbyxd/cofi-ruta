'use client';

import React, { useEffect } from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  Coffee,
  List,
  MapPin,
  Pencil,
  Phone,
  Users,
  X,
} from 'lucide-react';
import type {
  CoffeeShopDetail,
  CoffeeShopRow,
} from '../../../types/coffee-shops';
import { CoffeeShopStatusChip } from './CoffeeShopStatusChip';

export interface CoffeeShopDetailModalProps {
  isOpen: boolean;
  coffeeShop: CoffeeShopRow | null;
  detail?: CoffeeShopDetail | null;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  canSuspend: boolean;
  onClose: () => void;
  onEdit: () => void;
  onSuspend: () => void;
}

const LABEL_CLASS =
  'flex items-center gap-1.5 font-display text-[10px] font-bold uppercase tracking-[0.06em] text-deep-mocha';

/**
 * Ficha de una cafetería en modal (S3, S5).
 *
 * Se abre al tocar una fila del listado. Muestra el registro completo con las
 * acciones Cerrar / Editar / Suspender (esta última sólo para SUPERADMIN).
 * Escape y el scrim cierran el modal.
 */
export function CoffeeShopDetailModal({
  isOpen,
  coffeeShop,
  detail,
  isLoading = false,
  error = null,
  onRetry,
  canSuspend,
  onClose,
  onEdit,
  onSuspend,
}: CoffeeShopDetailModalProps) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !coffeeShop) return null;

  const menuCount =
    detail?.menu.length ?? coffeeShop.menuCount ?? null;
  const neighborhood = coffeeShop.neighborhood?.trim() || '—';
  const phone = detail?.phone?.trim() || '—';
  const staffLabel = `${coffeeShop.staffCount} ${
    coffeeShop.staffCount === 1 ? 'persona' : 'personas'
  }`;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center overflow-y-auto bg-espresso-ink/40 p-4 sm:items-center"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="coffee-shop-detail-title"
        className="w-full max-w-[640px] rounded-lg brutal-border bg-white p-5 shadow-brutal-lg"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-display text-[11px] font-bold uppercase tracking-[0.06em] text-deep-mocha">
              Ficha de la cafetería
            </p>
            <h2
              id="coffee-shop-detail-title"
              className="mt-1 flex items-center gap-2 font-display text-[22px] font-black uppercase leading-tight text-espresso-ink"
            >
              <Coffee size={18} strokeWidth={2.5} aria-hidden="true" />
              {coffeeShop.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            title="Cerrar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-espresso-ink bg-white text-espresso-ink shadow-brutal-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-crema-gold"
          >
            <X size={16} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>

        {isLoading && (
          <p
            role="status"
            className="mt-4 rounded-lg border-2 border-dashed border-espresso-ink/30 px-3 py-2 font-[family-name:var(--font-dm-sans)] text-xs font-semibold text-deep-mocha"
          >
            Cargando ficha de la cafetería…
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start justify-between gap-3 rounded-lg border-2 border-[#BA1A1A] bg-[#FFDAD6] px-3 py-2"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle
                size={16}
                strokeWidth={2.5}
                className="mt-0.5 shrink-0 text-[#93000A]"
                aria-hidden="true"
              />
              <p className="font-[family-name:var(--font-dm-sans)] text-xs font-semibold text-[#93000A]">
                {error}
              </p>
            </div>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="shrink-0 rounded-md border-2 border-espresso-ink bg-white px-2 py-1 font-display text-[10px] font-bold uppercase text-espresso-ink"
              >
                Reintentar
              </button>
            )}
          </div>
        )}

        <dl className="mt-4 grid grid-cols-1 gap-x-5 gap-y-2.5 sm:grid-cols-2">
          <div className="border-b-2 border-dashed border-espresso-ink/20 pb-2 sm:col-span-2">
            <dt className={LABEL_CLASS}>
              <List size={12} strokeWidth={2.5} aria-hidden="true" />
              Slug
            </dt>
            <dd className="mt-0.5 break-words font-[family-name:var(--font-dm-sans)] text-[13px] text-espresso-ink">
              {`/${coffeeShop.slug}`}
            </dd>
          </div>

          <div className="border-b-2 border-dashed border-espresso-ink/20 pb-2">
            <dt className={LABEL_CLASS}>
              <Check size={12} strokeWidth={2.5} aria-hidden="true" />
              Estado
            </dt>
            <dd className="mt-1">
              <CoffeeShopStatusChip status={coffeeShop.status} />
            </dd>
          </div>

          <div className="border-b-2 border-dashed border-espresso-ink/20 pb-2">
            <dt className={LABEL_CLASS}>
              <MapPin size={12} strokeWidth={2.5} aria-hidden="true" />
              Barrio
            </dt>
            <dd className="mt-0.5 break-words font-[family-name:var(--font-dm-sans)] text-[13px] text-espresso-ink">
              {neighborhood}
            </dd>
          </div>

          <div className="border-b-2 border-dashed border-espresso-ink/20 pb-2 sm:col-span-2">
            <dt className={LABEL_CLASS}>
              <MapPin size={12} strokeWidth={2.5} aria-hidden="true" />
              Dirección
            </dt>
            <dd className="mt-0.5 break-words font-[family-name:var(--font-dm-sans)] text-[13px] text-espresso-ink">
              {coffeeShop.address}
            </dd>
          </div>

          <div className="border-b-2 border-dashed border-espresso-ink/20 pb-2">
            <dt className={LABEL_CLASS}>
              <Phone size={12} strokeWidth={2.5} aria-hidden="true" />
              Teléfono
            </dt>
            <dd className="mt-0.5 break-words font-[family-name:var(--font-dm-sans)] text-[13px] text-espresso-ink">
              {phone}
            </dd>
          </div>

          <div className="border-b-2 border-dashed border-espresso-ink/20 pb-2">
            <dt className={LABEL_CLASS}>
              <Users size={12} strokeWidth={2.5} aria-hidden="true" />
              Staff
            </dt>
            <dd className="mt-0.5 break-words font-[family-name:var(--font-dm-sans)] text-[13px] text-espresso-ink">
              {staffLabel}
            </dd>
          </div>

          <div className="border-b-2 border-dashed border-espresso-ink/20 pb-2">
            <dt className={LABEL_CLASS}>
              <MapPin size={12} strokeWidth={2.5} aria-hidden="true" />
              Latitud
            </dt>
            <dd className="mt-0.5 break-words font-[family-name:var(--font-dm-sans)] text-[13px] text-espresso-ink">
              {String(coffeeShop.latitude)}
            </dd>
          </div>

          <div className="border-b-2 border-dashed border-espresso-ink/20 pb-2">
            <dt className={LABEL_CLASS}>
              <MapPin size={12} strokeWidth={2.5} aria-hidden="true" />
              Longitud
            </dt>
            <dd className="mt-0.5 break-words font-[family-name:var(--font-dm-sans)] text-[13px] text-espresso-ink">
              {String(coffeeShop.longitude)}
            </dd>
          </div>

          <div className="border-b-2 border-dashed border-espresso-ink/20 pb-2">
            <dt className={LABEL_CLASS}>
              <List size={12} strokeWidth={2.5} aria-hidden="true" />
              Ítems de menú
            </dt>
            <dd className="mt-0.5 break-words font-[family-name:var(--font-dm-sans)] text-[13px] text-espresso-ink">
              {menuCount ?? '—'}
            </dd>
          </div>
        </dl>

        <div className="mt-4 flex flex-col-reverse gap-3 border-t-2 border-dashed border-espresso-ink/40 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg brutal-border bg-white px-4 py-2.5 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-crema-gold"
          >
            <X size={13} strokeWidth={2.5} aria-hidden="true" />
            Cerrar
          </button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
            {canSuspend && coffeeShop.status !== 'SUSPENDED' && (
              <button
                type="button"
                onClick={onSuspend}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg brutal-border bg-terracotta px-4 py-2.5 font-display text-xs font-bold uppercase text-white shadow-brutal-sm transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-crema-gold"
              >
                <Ban size={13} strokeWidth={2.5} aria-hidden="true" />
                Suspender
              </button>
            )}
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg brutal-border bg-crema-gold px-4 py-2.5 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all hover:bg-gold-light active:translate-x-[2px] active:translate-y-[2px] active:shadow-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-crema-gold"
            >
              <Pencil size={13} strokeWidth={2.5} aria-hidden="true" />
              Editar
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
