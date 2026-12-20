'use client';

import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Coffee,
  Plus,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import type { CategoryRow } from '../../../types/coffee-shops';
import type { CoffeeShopWizardMenuItem } from './coffee-shop-wizard-submission';
import {
  OPENING_HOUR_DAYS,
  type DayHours,
  type OpeningHoursDraft,
} from './CoffeeShopOpeningHoursSection';
import { formatPrice } from './CoffeeShopMenuSection';

export type CoffeeShopWizardStep = 1 | 2 | 3;

const STEPS: Array<{
  step: CoffeeShopWizardStep;
  label: string;
}> = [
  { step: 1, label: 'Datos base' },
  { step: 2, label: 'Horarios' },
  { step: 3, label: 'Menú' },
];

function StepIcon({
  step,
  completed,
}: {
  step: CoffeeShopWizardStep;
  completed: boolean;
}) {
  if (completed) {
    return <Check size={14} strokeWidth={2.5} aria-hidden="true" />;
  }
  if (step === 1) {
    return <Coffee size={14} strokeWidth={2.5} aria-hidden="true" />;
  }
  if (step === 2) {
    return <Clock size={14} strokeWidth={2.5} aria-hidden="true" />;
  }
  return <UtensilsCrossed size={14} strokeWidth={2.5} aria-hidden="true" />;
}

export function CoffeeShopWizardIndicator({
  currentStep,
}: {
  currentStep: CoffeeShopWizardStep;
}) {
  return (
    <ol
      aria-label="Pasos del alta de cafetería"
      className="grid grid-cols-1 gap-2 sm:grid-cols-3"
    >
      {STEPS.map((entry) => {
        const active = entry.step === currentStep;
        const completed = entry.step < currentStep;
        return (
          <li
            key={entry.step}
            aria-current={active ? 'step' : undefined}
            className={`flex items-center gap-2 rounded-lg border-2 border-espresso-ink px-3 py-2 font-display text-[11px] font-bold uppercase tracking-[0.06em] shadow-brutal-sm ${
              active
                ? 'bg-crema-gold text-espresso-ink'
                : completed
                  ? 'bg-surface text-espresso-ink'
                  : 'bg-white text-espresso-ink/60'
            }`}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 border-espresso-ink bg-white text-espresso-ink">
              <StepIcon step={entry.step} completed={completed} />
            </span>
            <span>
              {entry.step}. {entry.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export interface CoffeeShopWizardHoursStepProps {
  hours: OpeningHoursDraft;
  onChange: (dayOfWeek: number, patch: Partial<DayHours>) => void;
  disabled?: boolean;
}

export function CoffeeShopWizardHoursStep({
  hours,
  onChange,
  disabled = false,
}: CoffeeShopWizardHoursStepProps) {
  return (
    <div className="flex flex-col gap-3">
      <p className="font-[family-name:var(--font-dm-sans)] text-xs text-espresso-ink/70">
        Cargá apertura y cierre de los días que atiende. Dejá un día vacío para
        marcarlo cerrado; podés saltear este paso.
      </p>

      <div className="flex flex-col divide-y-2 divide-espresso-ink/15 rounded-lg border-2 border-espresso-ink bg-white px-3">
        {OPENING_HOUR_DAYS.map((day) => {
          const entry = hours[day.dayOfWeek] ?? { open: '', close: '' };
          const closed = !entry.open && !entry.close;

          return (
            <div
              key={day.dayOfWeek}
              className="grid grid-cols-1 items-center gap-3 py-3 sm:grid-cols-[7rem_1fr_1fr_auto]"
            >
              <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-espresso-ink">
                {day.label}
              </span>

              <div>
                <label
                  htmlFor={`wizard-opening-hour-open-${day.dayOfWeek}`}
                  className="sr-only"
                >
                  Apertura {day.label}
                </label>
                <input
                  id={`wizard-opening-hour-open-${day.dayOfWeek}`}
                  type="time"
                  value={entry.open}
                  disabled={disabled}
                  onChange={(event) =>
                    onChange(day.dayOfWeek, { open: event.target.value })
                  }
                  aria-label={`Apertura ${day.label}`}
                  className="brutal-input w-full px-3 py-2 font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor={`wizard-opening-hour-close-${day.dayOfWeek}`}
                  className="sr-only"
                >
                  Cierre {day.label}
                </label>
                <input
                  id={`wizard-opening-hour-close-${day.dayOfWeek}`}
                  type="time"
                  value={entry.close}
                  disabled={disabled}
                  onChange={(event) =>
                    onChange(day.dayOfWeek, { close: event.target.value })
                  }
                  aria-label={`Cierre ${day.label}`}
                  className="brutal-input w-full px-3 py-2 font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink disabled:opacity-60"
                />
              </div>

              <span className="font-display text-[10px] font-bold uppercase tracking-wide text-espresso-ink/60 sm:text-right">
                {closed ? 'Cerrado' : 'Abierto'}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface CoffeeShopWizardMenuStepProps {
  items: CoffeeShopWizardMenuItem[];
  categories: CategoryRow[];
  categoriesLoading: boolean;
  categoriesError: string | null;
  onRetryCategories: () => void;
  onOpenAddItem: () => void;
  onRemoveItem: (key: string) => void;
  disabled?: boolean;
}

export function CoffeeShopWizardMenuStep({
  items,
  categories,
  categoriesLoading,
  categoriesError,
  onRetryCategories,
  onOpenAddItem,
  onRemoveItem,
  disabled = false,
}: CoffeeShopWizardMenuStepProps) {
  const canAdd = !disabled && categories.length > 0;

  const categoryName = (categoryId: string) =>
    categories.find((category) => category.id === categoryId)?.name ??
    categoryId;

  return (
    <div className="flex flex-col gap-3">
      <p className="font-[family-name:var(--font-dm-sans)] text-xs text-espresso-ink/70">
        Armá los ítems del menú antes de crear la cafetería. Podés saltear este
        paso y cargarlos después desde la ficha.
      </p>

      {categoriesLoading && (
        <p
          role="status"
          className="rounded-lg border-2 border-dashed border-espresso-ink/30 px-3 py-2 font-[family-name:var(--font-dm-sans)] text-xs font-semibold text-deep-mocha"
        >
          Cargando categorías…
        </p>
      )}

      {categoriesError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-lg border-2 bg-[#FFDAD6] px-3 py-2"
          style={{ borderColor: '#BA1A1A' }}
        >
          <p className="font-[family-name:var(--font-dm-sans)] text-xs font-semibold text-[#93000A]">
            {categoriesError}
          </p>
          <button
            type="button"
            onClick={onRetryCategories}
            disabled={disabled}
            className="shrink-0 rounded-md border-2 border-espresso-ink bg-white px-2 py-1 font-display text-[10px] font-bold uppercase text-espresso-ink disabled:opacity-50"
          >
            Reintentar
          </button>
        </div>
      )}

      {!categoriesLoading &&
        !categoriesError &&
        categories.length === 0 && (
          <p className="font-[family-name:var(--font-dm-sans)] text-xs text-espresso-ink/70">
            No hay categorías disponibles para cargar ítems.
          </p>
        )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-display text-[11px] font-bold uppercase tracking-[0.06em] text-deep-mocha">
          {items.length} {items.length === 1 ? 'ítem' : 'ítems'}
        </span>
        <button
          type="button"
          onClick={onOpenAddItem}
          disabled={!canAdd}
          className="inline-flex items-center gap-1.5 rounded-lg brutal-border bg-white px-3 py-2 font-display text-[11px] font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
          Agregar ítem
        </button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-lg border-2 border-dashed border-espresso-ink/30 bg-surface px-4 py-6 text-center">
          <p className="font-display text-sm font-black uppercase tracking-tight text-espresso-ink">
            Sin ítems agregados
          </p>
          <p className="mt-1 font-[family-name:var(--font-dm-sans)] text-xs text-espresso-ink/70">
            Podés crear la cafetería sin menú y cargarlo después.
          </p>
        </div>
      ) : (
        <ul className="divide-y-2 divide-espresso-ink overflow-hidden rounded-lg border-2 border-espresso-ink bg-white">
          {items.map((item) => (
            <li
              key={item.key}
              className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-[family-name:var(--font-dm-sans)] text-sm font-bold text-espresso-ink">
                    {item.payload.name}
                  </span>
                  <span className="rounded-full border-2 border-espresso-ink bg-white px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide shadow-brutal-sm text-espresso-ink">
                    {categoryName(item.payload.categoryId)}
                  </span>
                </div>
                {item.payload.description && (
                  <p className="mt-1 font-[family-name:var(--font-dm-sans)] text-xs text-espresso-ink/70">
                    {item.payload.description}
                  </p>
                )}
              </div>
              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <span className="font-display text-sm font-bold text-espresso-ink">
                  {formatPrice(item.payload.price)}
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveItem(item.key)}
                  disabled={disabled}
                  aria-label={`Quitar ${item.payload.name}`}
                  title="Quitar ítem de la lista"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-espresso-ink bg-white text-espresso-ink shadow-brutal-sm transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Trash2 size={15} strokeWidth={2.5} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export interface CoffeeShopWizardFooterProps {
  step: CoffeeShopWizardStep;
  submitting: boolean;
  retrying: boolean;
  onCancel: () => void;
  onBack: () => void;
  backDisabled?: boolean;
}

export function CoffeeShopWizardFooter({
  step,
  submitting,
  retrying,
  onCancel,
  onBack,
  backDisabled = false,
}: CoffeeShopWizardFooterProps) {
  const primaryLabel =
    step < 3
      ? 'Siguiente'
      : submitting
        ? 'Creando…'
        : retrying
          ? 'Reintentar'
          : 'Crear cafetería';

  return (
    <div className="flex flex-col-reverse gap-3 border-t-2 border-dashed border-espresso-ink/40 pt-4 sm:flex-row sm:items-center sm:justify-between">
      <button
        type="button"
        onClick={onCancel}
        disabled={submitting}
        className="rounded-lg brutal-border bg-white px-4 py-2.5 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50"
      >
        Cancelar
      </button>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
        {step > 1 && (
          <button
            type="button"
            onClick={onBack}
            disabled={submitting || backDisabled}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg brutal-border bg-white px-4 py-2.5 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ArrowLeft size={14} strokeWidth={2.5} aria-hidden="true" />
            Anterior
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg brutal-border bg-crema-gold px-4 py-2.5 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
            submitting
              ? 'translate-x-[2px] translate-y-[2px] shadow-none'
              : 'hover:bg-gold-light active:translate-x-[2px] active:translate-y-[2px] active:shadow-none'
          }`}
        >
          {primaryLabel}
          {step < 3 && (
            <ArrowRight size={14} strokeWidth={2.5} aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}
