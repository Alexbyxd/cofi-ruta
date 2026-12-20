'use client';

import React, { useState } from 'react';
import {
  openingHoursPayloadSchema,
  type OpeningHour,
  type OpeningHourPayload,
  type OpeningHoursPayload,
} from '../../../types/coffee-shops';
import { coffeeShopsErrorMessage } from '../../../services/coffee-shops.service';

export interface CoffeeShopOpeningHoursSectionProps {
  openingHours: OpeningHour[];
  onSave: (payload: OpeningHoursPayload) => Promise<void>;
}

/** ISO-8601: 1 = lunes … 7 = domingo (igual que `prisma/seed-data/cafes.json`). */
export const OPENING_HOUR_DAYS: ReadonlyArray<{
  dayOfWeek: number;
  label: string;
}> = [
  { dayOfWeek: 1, label: 'Lunes' },
  { dayOfWeek: 2, label: 'Martes' },
  { dayOfWeek: 3, label: 'Miércoles' },
  { dayOfWeek: 4, label: 'Jueves' },
  { dayOfWeek: 5, label: 'Viernes' },
  { dayOfWeek: 6, label: 'Sábado' },
  { dayOfWeek: 7, label: 'Domingo' },
];

export type DayHours = { open: string; close: string };
export type OpeningHoursDraft = Record<number, DayHours>;

/** El input `time` sólo acepta `HH:MM`; el backend puede mandar `HH:MM:SS`. */
function normalizeTime(value: string): string {
  return /^\d{2}:\d{2}/.test(value) ? value.slice(0, 5) : '';
}

export function buildOpeningHoursDraft(
  openingHours: OpeningHour[] = [],
): OpeningHoursDraft {
  const state: OpeningHoursDraft = {};
  for (const day of OPENING_HOUR_DAYS) {
    state[day.dayOfWeek] = { open: '', close: '' };
  }
  for (const entry of openingHours) {
    const current = state[entry.dayOfWeek];
    // Un día con varios rangos (el scrape puede traerlos) se edita con un solo
    // par apertura/cierre: se toma el primero y el PUT reemplaza el set entero.
    if (current && !current.open && !current.close) {
      state[entry.dayOfWeek] = {
        open: normalizeTime(entry.open),
        close: normalizeTime(entry.close),
      };
    }
  }
  return state;
}

export type OpeningHoursCollection =
  | { ok: true; payload: OpeningHoursPayload }
  | { ok: false; error: string };

/**
 * Reglas compartidas entre la ficha y el wizard: un día con ambos campos
 * vacíos queda cerrado y no viaja; con sólo uno de los dos es un error.
 */
export function collectOpeningHours(
  hours: OpeningHoursDraft,
): OpeningHoursCollection {
  const collected: OpeningHourPayload[] = [];
  for (const day of OPENING_HOUR_DAYS) {
    const entry = hours[day.dayOfWeek] ?? { open: '', close: '' };
    if (!entry.open && !entry.close) continue;
    if (!entry.open || !entry.close) {
      return {
        ok: false,
        error: `${day.label}: completá apertura y cierre, o dejá el día libre.`,
      };
    }
    collected.push({
      dayOfWeek: day.dayOfWeek,
      open: entry.open,
      close: entry.close,
    });
  }

  const parsed = openingHoursPayloadSchema.safeParse({ hours: collected });
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ?? 'Revisá los horarios cargados.',
    };
  }

  return { ok: true, payload: parsed.data };
}

/**
 * Horarios de la cafetería (S2): siete filas (lunes a domingo), un par
 * apertura/cierre por día y PUT del set completo. Un día con ambos campos
 * vacíos queda cerrado y no viaja en `hours`.
 */
export const CoffeeShopOpeningHoursSection: React.FC<
  CoffeeShopOpeningHoursSectionProps
> = ({ openingHours, onSave }) => {
  const [hours, setHours] = useState<OpeningHoursDraft>(() =>
    buildOpeningHoursDraft(openingHours),
  );
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // El estado se siembra de la prop y la pantalla resetea la sección con `key`
  // cuando cambia la cafetería o se recarga la ficha.

  const setDay = (dayOfWeek: number, patch: Partial<DayHours>) => {
    setSaved(false);
    setSubmitError(null);
    setHours((current) => ({
      ...current,
      [dayOfWeek]: {
        open: current[dayOfWeek]?.open ?? '',
        close: current[dayOfWeek]?.close ?? '',
        ...patch,
      },
    }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    setSaved(false);

    const collection = collectOpeningHours(hours);
    if (!collection.ok) {
      setSubmitError(collection.error);
      return;
    }

    setSubmitting(true);
    try {
      await onSave(collection.payload);
      setSaved(true);
    } catch (error) {
      setSubmitError(coffeeShopsErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Editar horarios de atención"
      className="flex flex-col gap-4"
      noValidate
    >
      <div className="flex flex-col divide-y-2 divide-espresso-ink/15">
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
                  htmlFor={`opening-hour-open-${day.dayOfWeek}`}
                  className="sr-only"
                >
                  Apertura {day.label}
                </label>
                <input
                  id={`opening-hour-open-${day.dayOfWeek}`}
                  type="time"
                  value={entry.open}
                  onChange={(event) =>
                    setDay(day.dayOfWeek, { open: event.target.value })
                  }
                  aria-label={`Apertura ${day.label}`}
                  className="brutal-input w-full px-3 py-2 font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink"
                />
              </div>

              <div>
                <label
                  htmlFor={`opening-hour-close-${day.dayOfWeek}`}
                  className="sr-only"
                >
                  Cierre {day.label}
                </label>
                <input
                  id={`opening-hour-close-${day.dayOfWeek}`}
                  type="time"
                  value={entry.close}
                  onChange={(event) =>
                    setDay(day.dayOfWeek, { close: event.target.value })
                  }
                  aria-label={`Cierre ${day.label}`}
                  className="brutal-input w-full px-3 py-2 font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink"
                />
              </div>

              <span className="font-display text-[10px] font-bold uppercase tracking-wide text-espresso-ink/60 sm:text-right">
                {closed ? 'Cerrado' : 'Abierto'}
              </span>
            </div>
          );
        })}
      </div>

      {submitError && (
        <div
          role="alert"
          className="rounded-lg border-2 bg-[#FFDAD6] px-3 py-2 font-[family-name:var(--font-dm-sans)] text-xs font-semibold text-[#93000A]"
          style={{ borderColor: '#BA1A1A' }}
        >
          {submitError}
        </div>
      )}

      <div className="flex flex-col-reverse items-stretch gap-3 border-t-2 border-dashed border-espresso-ink/40 pt-4 sm:flex-row sm:items-center sm:justify-between">
        {saved ? (
          <p
            role="status"
            className="font-display text-[11px] font-bold uppercase tracking-[0.06em] text-deep-mocha"
          >
            Horarios guardados.
          </p>
        ) : (
          <span className="font-[family-name:var(--font-dm-sans)] text-xs text-espresso-ink/60">
            Dejá un día vacío para marcarlo cerrado.
          </span>
        )}
        <button
          type="submit"
          disabled={submitting}
          className={`rounded-lg brutal-border bg-crema-gold px-4 py-2.5 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
            submitting
              ? 'translate-x-[2px] translate-y-[2px] shadow-none'
              : 'hover:bg-gold-light active:translate-x-[2px] active:translate-y-[2px] active:shadow-none'
          }`}
        >
          {submitting ? 'Guardando…' : 'Guardar horarios'}
        </button>
      </div>
    </form>
  );
};
