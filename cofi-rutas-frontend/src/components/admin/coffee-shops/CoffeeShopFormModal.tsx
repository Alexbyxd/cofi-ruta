'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  createCoffeeShopPayloadSchema,
  updateCoffeeShopPayloadSchema,
  type CoffeeShopDetail,
  type CreateCoffeeShopPayload,
  type UpdateCoffeeShopPayload,
} from '../../../types/coffee-shops';
import {
  CoffeeShopsApiError,
  coffeeShopsErrorMessage,
} from '../../../services/coffee-shops.service';

export interface CoffeeShopFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate?: (payload: CreateCoffeeShopPayload) => Promise<void>;
  coffeeShop?: CoffeeShopDetail | null;
  onUpdate?: (payload: UpdateCoffeeShopPayload) => Promise<void>;
}

type FieldName =
  | 'name'
  | 'slug'
  | 'description'
  | 'address'
  | 'neighborhood'
  | 'latitude'
  | 'longitude'
  | 'phone'
  | 'whatsapp'
  | 'instagram';

type FieldErrors = Partial<Record<FieldName, string>>;

const FIELD_NAMES: FieldName[] = [
  'name',
  'slug',
  'description',
  'address',
  'neighborhood',
  'latitude',
  'longitude',
  'phone',
  'whatsapp',
  'instagram',
];

const OPTIONAL_FIELDS = [
  'description',
  'neighborhood',
  'phone',
  'whatsapp',
  'instagram',
] as const;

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

function toCoordinate(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (trimmed === '') return undefined;
  return Number(trimmed);
}

function issuesToFieldErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>,
): FieldErrors {
  return issues.reduce<FieldErrors>((accumulator, issue) => {
    const field = String(issue.path[0] ?? '') as FieldName;
    if (FIELD_NAMES.includes(field) && !accumulator[field]) {
      accumulator[field] = issue.message;
    }
    return accumulator;
  }, {});
}

/**
 * Modal de alta de cafetería (DESIGN.md, "Modals & Forms").
 *
 * Sólo datos base (S2): el alta y el `status` son de SUPERADMIN (S5), por eso
 * la pantalla que lo abre ya está restringida a ese rol. Los horarios, el menú
 * y el staff se editan dentro de la ficha. El backend es la autoridad final: un
 * `400` de campo marca el input y un error de dominio se imprime arriba del
 * footer sin cerrar el modal.
 */
export const CoffeeShopFormModal: React.FC<CoffeeShopFormModalProps> = ({
  isOpen,
  onClose,
  onCreate,
  coffeeShop = null,
  onUpdate,
}) => {
  const existing = coffeeShop;
  const isEdit = existing !== null;
  const [name, setName] = useState(existing?.name ?? '');
  const [slug, setSlug] = useState(existing?.slug ?? '');
  const [description, setDescription] = useState(
    existing?.description ?? '',
  );
  const [address, setAddress] = useState(existing?.address ?? '');
  const [neighborhood, setNeighborhood] = useState(
    existing?.neighborhood ?? '',
  );
  const [latitude, setLatitude] = useState(
    existing ? String(existing.latitude) : '',
  );
  const [longitude, setLongitude] = useState(
    existing ? String(existing.longitude) : '',
  );
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [whatsapp, setWhatsapp] = useState(existing?.whatsapp ?? '');
  const [instagram, setInstagram] = useState(existing?.instagram ?? '');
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
    setSubmitError(coffeeShopsErrorMessage(error));
    if (error instanceof CoffeeShopsApiError) {
      setFieldErrors(error.fieldErrors as FieldErrors);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    setFieldErrors({});

    const raw = {
      name,
      slug,
      description,
      address,
      neighborhood,
      latitude: toCoordinate(latitude),
      longitude: toCoordinate(longitude),
      phone,
      whatsapp,
      instagram,
    };
    const parsed = isEdit
      ? updateCoffeeShopPayloadSchema.safeParse(raw)
      : createCoffeeShopPayloadSchema.safeParse(raw);

    if (!parsed.success) {
      setFieldErrors(issuesToFieldErrors(parsed.error.issues));
      return;
    }

    // Los opcionales vacíos no viajan: el DTO del backend valida la forma
    // exacta y un string vacío no es un dato, es la ausencia del dato.
    const payload = { ...parsed.data } as CreateCoffeeShopPayload &
      UpdateCoffeeShopPayload;
    for (const field of OPTIONAL_FIELDS) {
      if (!payload[field]) delete payload[field];
    }

    setSubmitting(true);
    try {
      if (isEdit) {
        if (!onUpdate || !existing) {
          throw new Error('No se configuró el guardado de la edición.');
        }
        await onUpdate(payload);
      } else {
        if (!onCreate) {
          throw new Error('No se configuró el alta de la cafetería.');
        }
        await onCreate(payload);
      }
      setSubmitting(false);
      onClose();
    } catch (error) {
      setSubmitting(false);
      applyRequestError(error);
    }
  };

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
        aria-labelledby="coffee-shop-modal-title"
        className="w-full max-w-[520px] rounded-lg brutal-border bg-white p-5 shadow-brutal-lg sm:p-6"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="font-display text-[11px] font-bold uppercase tracking-[0.06em] text-deep-mocha">
              {isEdit ? 'Editar cafetería' : 'Nueva cafetería'}
            </p>
            <h2
              id="coffee-shop-modal-title"
              className="mt-1 font-display text-xl font-black uppercase leading-none tracking-tight text-espresso-ink"
            >
              {isEdit ? 'Editar cafetería' : 'Nueva cafetería'}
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="coffee-shop-name" className={LABEL_CLASS}>
                Nombre
              </label>
              <input
                id="coffee-shop-name"
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="off"
                placeholder="Café Central"
                aria-invalid={Boolean(fieldErrors.name)}
                style={invalidStyle(Boolean(fieldErrors.name))}
                className={`${INPUT_CLASS} mt-1`}
              />
              <FieldMessage message={fieldErrors.name} />
            </div>

            <div>
              <label htmlFor="coffee-shop-slug" className={LABEL_CLASS}>
                Slug
              </label>
              <input
                id="coffee-shop-slug"
                type="text"
                value={slug}
                onChange={(event) => setSlug(event.target.value)}
                autoComplete="off"
                placeholder="cafe-central"
                aria-invalid={Boolean(fieldErrors.slug)}
                style={invalidStyle(Boolean(fieldErrors.slug))}
                className={`${INPUT_CLASS} mt-1`}
              />
              <FieldMessage message={fieldErrors.slug} />
            </div>
          </div>

          <div>
            <label htmlFor="coffee-shop-address" className={LABEL_CLASS}>
              Dirección
            </label>
            <input
              id="coffee-shop-address"
              type="text"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              autoComplete="off"
              placeholder="Calle Bolívar 123, Oruro"
              aria-invalid={Boolean(fieldErrors.address)}
              style={invalidStyle(Boolean(fieldErrors.address))}
              className={`${INPUT_CLASS} mt-1`}
            />
            <FieldMessage message={fieldErrors.address} />
          </div>

          <div>
            <label htmlFor="coffee-shop-neighborhood" className={LABEL_CLASS}>
              Barrio
            </label>
            <input
              id="coffee-shop-neighborhood"
              type="text"
              value={neighborhood}
              onChange={(event) => setNeighborhood(event.target.value)}
              autoComplete="off"
              placeholder="Centro"
              aria-invalid={Boolean(fieldErrors.neighborhood)}
              style={invalidStyle(Boolean(fieldErrors.neighborhood))}
              className={`${INPUT_CLASS} mt-1`}
            />
            <FieldMessage message={fieldErrors.neighborhood} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="coffee-shop-latitude" className={LABEL_CLASS}>
                Latitud
              </label>
              <input
                id="coffee-shop-latitude"
                type="number"
                step="any"
                value={latitude}
                onChange={(event) => setLatitude(event.target.value)}
                autoComplete="off"
                placeholder="-17.966667"
                aria-invalid={Boolean(fieldErrors.latitude)}
                style={invalidStyle(Boolean(fieldErrors.latitude))}
                className={`${INPUT_CLASS} mt-1`}
              />
              <FieldMessage message={fieldErrors.latitude} />
            </div>

            <div>
              <label htmlFor="coffee-shop-longitude" className={LABEL_CLASS}>
                Longitud
              </label>
              <input
                id="coffee-shop-longitude"
                type="number"
                step="any"
                value={longitude}
                onChange={(event) => setLongitude(event.target.value)}
                autoComplete="off"
                placeholder="-67.116667"
                aria-invalid={Boolean(fieldErrors.longitude)}
                style={invalidStyle(Boolean(fieldErrors.longitude))}
                className={`${INPUT_CLASS} mt-1`}
              />
              <FieldMessage message={fieldErrors.longitude} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="coffee-shop-phone" className={LABEL_CLASS}>
                Teléfono
              </label>
              <input
                id="coffee-shop-phone"
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                autoComplete="off"
                placeholder="+591 71234567"
                aria-invalid={Boolean(fieldErrors.phone)}
                style={invalidStyle(Boolean(fieldErrors.phone))}
                className={`${INPUT_CLASS} mt-1`}
              />
              <FieldMessage message={fieldErrors.phone} />
            </div>

            <div>
              <label htmlFor="coffee-shop-whatsapp" className={LABEL_CLASS}>
                WhatsApp
              </label>
              <input
                id="coffee-shop-whatsapp"
                type="tel"
                value={whatsapp}
                onChange={(event) => setWhatsapp(event.target.value)}
                autoComplete="off"
                placeholder="+591 71234567"
                aria-invalid={Boolean(fieldErrors.whatsapp)}
                style={invalidStyle(Boolean(fieldErrors.whatsapp))}
                className={`${INPUT_CLASS} mt-1`}
              />
              <FieldMessage message={fieldErrors.whatsapp} />
            </div>
          </div>

          <div>
            <label htmlFor="coffee-shop-instagram" className={LABEL_CLASS}>
              Instagram
            </label>
            <input
              id="coffee-shop-instagram"
              type="text"
              value={instagram}
              onChange={(event) => setInstagram(event.target.value)}
              autoComplete="off"
              placeholder="cafecentral"
              aria-invalid={Boolean(fieldErrors.instagram)}
              style={invalidStyle(Boolean(fieldErrors.instagram))}
              className={`${INPUT_CLASS} mt-1`}
            />
            <FieldMessage message={fieldErrors.instagram} />
          </div>

          <div>
            <label htmlFor="coffee-shop-description" className={LABEL_CLASS}>
              Descripción
            </label>
            <textarea
              id="coffee-shop-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
              placeholder="Café de especialidad en el centro de Oruro"
              aria-invalid={Boolean(fieldErrors.description)}
              style={invalidStyle(Boolean(fieldErrors.description))}
              className={`${INPUT_CLASS} mt-1 resize-y`}
            />
            <FieldMessage message={fieldErrors.description} />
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
              {submitting
                ? isEdit
                  ? 'Guardando…'
                  : 'Creando…'
                : isEdit
                  ? 'Guardar cambios'
                  : 'Crear cafetería'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
