'use client';

import React, { useState } from 'react';
import {
  updateCoffeeShopPayloadSchema,
  type CoffeeShopDetail,
  type UpdateCoffeeShopPayload,
} from '../../../types/coffee-shops';
import {
  CoffeeShopsApiError,
  coffeeShopsErrorMessage,
} from '../../../services/coffee-shops.service';

export interface CoffeeShopBaseFormProps {
  shop: CoffeeShopDetail;
  onSave: (payload: UpdateCoffeeShopPayload) => Promise<void>;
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
  | 'instagram'
  | 'coverUrl';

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
  'coverUrl',
];

const OPTIONAL_FIELDS = [
  'description',
  'neighborhood',
  'phone',
  'whatsapp',
  'instagram',
  'coverUrl',
] as const;

const LABEL_CLASS =
  'font-display text-[11px] font-bold uppercase tracking-[0.06em] text-espresso-ink';
const INPUT_CLASS =
  'brutal-input w-full px-3 py-2.5 font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink placeholder:text-espresso-ink/50';

function textValue(value: string | null | undefined): string {
  return value ?? '';
}

function toCoordinate(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (trimmed === '') return undefined;
  return Number(trimmed);
}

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
    const field = String(issue.path[0] ?? '') as FieldName;
    if (FIELD_NAMES.includes(field) && !accumulator[field]) {
      accumulator[field] = issue.message;
    }
    return accumulator;
  }, {});
}

/**
 * Formulario de datos base de la ficha (S2, S4).
 *
 * Hace PATCH de los campos base. El `status` no está acá a propósito: el único
 * cambio de estado de la UI es la suspensión, que se ofrece sólo a SUPERADMIN
 * (S5). Un OWNER que mandara `status` en el PATCH recibiría
 * `403 STATUS_REQUIRES_SUPERADMIN`.
 */
export const CoffeeShopBaseForm: React.FC<CoffeeShopBaseFormProps> = ({
  shop,
  onSave,
}) => {
  const [name, setName] = useState(shop.name);
  const [slug, setSlug] = useState(shop.slug);
  const [address, setAddress] = useState(shop.address);
  const [neighborhood, setNeighborhood] = useState(
    textValue(shop.neighborhood),
  );
  const [latitude, setLatitude] = useState(String(shop.latitude));
  const [longitude, setLongitude] = useState(String(shop.longitude));
  const [phone, setPhone] = useState(textValue(shop.phone));
  const [whatsapp, setWhatsapp] = useState(textValue(shop.whatsapp));
  const [instagram, setInstagram] = useState(textValue(shop.instagram));
  const [coverUrl, setCoverUrl] = useState(textValue(shop.coverUrl));
  const [description, setDescription] = useState(textValue(shop.description));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // El estado se siembra de la prop y la pantalla resetea el formulario con
  // `key` cuando cambia la cafetería: el formulario es el único editor de los
  // datos base, así que no necesita resincronizarse tras su propio PATCH.

  const touch = () => {
    setSaved(false);
    setSubmitError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    setFieldErrors({});
    setSaved(false);

    const parsed = updateCoffeeShopPayloadSchema.safeParse({
      name,
      slug,
      address,
      neighborhood,
      latitude: toCoordinate(latitude),
      longitude: toCoordinate(longitude),
      phone,
      whatsapp,
      instagram,
      coverUrl,
      description,
    });

    if (!parsed.success) {
      setFieldErrors(issuesToFieldErrors(parsed.error.issues));
      return;
    }

    const payload: UpdateCoffeeShopPayload = { ...parsed.data };
    for (const field of OPTIONAL_FIELDS) {
      if (!payload[field]) delete payload[field];
    }

    setSubmitting(true);
    try {
      await onSave(payload);
      setSaved(true);
    } catch (error) {
      setSubmitError(coffeeShopsErrorMessage(error));
      if (error instanceof CoffeeShopsApiError) {
        setFieldErrors(error.fieldErrors as FieldErrors);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Editar datos base"
      className="flex flex-col gap-4"
      noValidate
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="coffee-shop-base-name" className={LABEL_CLASS}>
            Nombre
          </label>
          <input
            id="coffee-shop-base-name"
            type="text"
            value={name}
            onChange={(event) => {
              touch();
              setName(event.target.value);
            }}
            aria-invalid={Boolean(fieldErrors.name)}
            style={invalidStyle(Boolean(fieldErrors.name))}
            className={`${INPUT_CLASS} mt-1`}
          />
          <FieldMessage message={fieldErrors.name} />
        </div>

        <div>
          <label htmlFor="coffee-shop-base-slug" className={LABEL_CLASS}>
            Slug
          </label>
          <input
            id="coffee-shop-base-slug"
            type="text"
            value={slug}
            onChange={(event) => {
              touch();
              setSlug(event.target.value);
            }}
            aria-invalid={Boolean(fieldErrors.slug)}
            style={invalidStyle(Boolean(fieldErrors.slug))}
            className={`${INPUT_CLASS} mt-1`}
          />
          <FieldMessage message={fieldErrors.slug} />
        </div>
      </div>

      <div>
        <label htmlFor="coffee-shop-base-address" className={LABEL_CLASS}>
          Dirección
        </label>
        <input
          id="coffee-shop-base-address"
          type="text"
          value={address}
          onChange={(event) => {
            touch();
            setAddress(event.target.value);
          }}
          aria-invalid={Boolean(fieldErrors.address)}
          style={invalidStyle(Boolean(fieldErrors.address))}
          className={`${INPUT_CLASS} mt-1`}
        />
        <FieldMessage message={fieldErrors.address} />
      </div>

      <div>
        <label htmlFor="coffee-shop-base-neighborhood" className={LABEL_CLASS}>
          Barrio
        </label>
        <input
          id="coffee-shop-base-neighborhood"
          type="text"
          value={neighborhood}
          onChange={(event) => {
            touch();
            setNeighborhood(event.target.value);
          }}
          aria-invalid={Boolean(fieldErrors.neighborhood)}
          style={invalidStyle(Boolean(fieldErrors.neighborhood))}
          className={`${INPUT_CLASS} mt-1`}
        />
        <FieldMessage message={fieldErrors.neighborhood} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="coffee-shop-base-latitude" className={LABEL_CLASS}>
            Latitud
          </label>
          <input
            id="coffee-shop-base-latitude"
            type="number"
            step="any"
            value={latitude}
            onChange={(event) => {
              touch();
              setLatitude(event.target.value);
            }}
            aria-invalid={Boolean(fieldErrors.latitude)}
            style={invalidStyle(Boolean(fieldErrors.latitude))}
            className={`${INPUT_CLASS} mt-1`}
          />
          <FieldMessage message={fieldErrors.latitude} />
        </div>

        <div>
          <label htmlFor="coffee-shop-base-longitude" className={LABEL_CLASS}>
            Longitud
          </label>
          <input
            id="coffee-shop-base-longitude"
            type="number"
            step="any"
            value={longitude}
            onChange={(event) => {
              touch();
              setLongitude(event.target.value);
            }}
            aria-invalid={Boolean(fieldErrors.longitude)}
            style={invalidStyle(Boolean(fieldErrors.longitude))}
            className={`${INPUT_CLASS} mt-1`}
          />
          <FieldMessage message={fieldErrors.longitude} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="coffee-shop-base-phone" className={LABEL_CLASS}>
            Teléfono
          </label>
          <input
            id="coffee-shop-base-phone"
            type="tel"
            value={phone}
            onChange={(event) => {
              touch();
              setPhone(event.target.value);
            }}
            aria-invalid={Boolean(fieldErrors.phone)}
            style={invalidStyle(Boolean(fieldErrors.phone))}
            className={`${INPUT_CLASS} mt-1`}
          />
          <FieldMessage message={fieldErrors.phone} />
        </div>

        <div>
          <label htmlFor="coffee-shop-base-whatsapp" className={LABEL_CLASS}>
            WhatsApp
          </label>
          <input
            id="coffee-shop-base-whatsapp"
            type="tel"
            value={whatsapp}
            onChange={(event) => {
              touch();
              setWhatsapp(event.target.value);
            }}
            aria-invalid={Boolean(fieldErrors.whatsapp)}
            style={invalidStyle(Boolean(fieldErrors.whatsapp))}
            className={`${INPUT_CLASS} mt-1`}
          />
          <FieldMessage message={fieldErrors.whatsapp} />
        </div>
      </div>

      <div>
        <label htmlFor="coffee-shop-base-instagram" className={LABEL_CLASS}>
          Instagram
        </label>
        <input
          id="coffee-shop-base-instagram"
          type="text"
          value={instagram}
          onChange={(event) => {
            touch();
            setInstagram(event.target.value);
          }}
          aria-invalid={Boolean(fieldErrors.instagram)}
          style={invalidStyle(Boolean(fieldErrors.instagram))}
          className={`${INPUT_CLASS} mt-1`}
        />
        <FieldMessage message={fieldErrors.instagram} />
      </div>

      <div>
        <label htmlFor="coffee-shop-base-cover-url" className={LABEL_CLASS}>
          URL de portada
        </label>
        <input
          id="coffee-shop-base-cover-url"
          name="coverUrl"
          type="url"
          value={coverUrl}
          onChange={(event) => {
            touch();
            setCoverUrl(event.target.value);
          }}
          aria-invalid={Boolean(fieldErrors.coverUrl)}
          style={invalidStyle(Boolean(fieldErrors.coverUrl))}
          className={`${INPUT_CLASS} mt-1`}
        />
        <FieldMessage message={fieldErrors.coverUrl} />
      </div>

      <div>
        <label htmlFor="coffee-shop-base-description" className={LABEL_CLASS}>
          Descripción
        </label>
        <textarea
          id="coffee-shop-base-description"
          rows={3}
          value={description}
          onChange={(event) => {
            touch();
            setDescription(event.target.value);
          }}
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

      <div className="flex flex-col-reverse items-stretch gap-3 border-t-2 border-dashed border-espresso-ink/40 pt-4 sm:flex-row sm:items-center sm:justify-between">
        {saved ? (
          <p
            role="status"
            className="font-display text-[11px] font-bold uppercase tracking-[0.06em] text-deep-mocha"
          >
            Datos guardados.
          </p>
        ) : (
          <span />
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
          {submitting ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </div>
    </form>
  );
};
