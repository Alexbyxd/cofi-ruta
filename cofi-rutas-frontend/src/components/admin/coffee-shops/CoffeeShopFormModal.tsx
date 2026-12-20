'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  coffeeShopStatusLabels,
  createCoffeeShopPayloadSchema,
  updateCoffeeShopPayloadSchema,
  type CategoryRow,
  type CoffeeShopDetail,
  type CoffeeShopStatus,
  type CreateCoffeeShopPayload,
  type CreateMenuItemPayload,
  type UpdateCoffeeShopPayload,
} from '../../../types/coffee-shops';
import {
  CoffeeShopsApiError,
  coffeeShopsErrorMessage,
  coffeeShopsService,
} from '../../../services/coffee-shops.service';
import { MenuItemFormModal } from './MenuItemFormModal';
import {
  buildOpeningHoursDraft,
  collectOpeningHours,
  type OpeningHoursDraft,
} from './CoffeeShopOpeningHoursSection';
import {
  CoffeeShopWizardFooter,
  CoffeeShopWizardHoursStep,
  CoffeeShopWizardIndicator,
  CoffeeShopWizardMenuStep,
  type CoffeeShopWizardStep,
} from './CoffeeShopWizardSteps';
import {
  INITIAL_WIZARD_PROGRESS,
  submitCoffeeShopWizard,
  type CoffeeShopWizardMenuItem,
  type CoffeeShopWizardProgress,
} from './coffee-shop-wizard-submission';

export interface CoffeeShopFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate?: (payload: CreateCoffeeShopPayload) => Promise<CoffeeShopDetail>;
  onCreated?: () => void;
  coffeeShop?: CoffeeShopDetail | null;
  onUpdate?: (payload: UpdateCoffeeShopPayload) => Promise<void>;
  canManageStatus?: boolean;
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
  | 'coverUrl'
  | 'status';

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
  'status',
];

const OPTIONAL_FIELDS = [
  'description',
  'neighborhood',
  'phone',
  'whatsapp',
  'instagram',
  'coverUrl',
] as const;

const STATUS_OPTIONS: CoffeeShopStatus[] = [
  'DRAFT',
  'ACTIVE',
  'SUSPENDED',
];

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
 * Modal de alta y edición de cafetería (DESIGN.md, "Modals & Forms").
 *
 * El alta (S9) es un wizard de tres pasos —datos base, horarios y menú— que
 * crea la cafetería, guarda los horarios y crea cada ítem. Si el `POST` inicial
 * funciona y falla un paso posterior, el id creado y lo ya creado quedan en
 * `progress`: reintentar no vuelve a crear la cafetería (el slug chocaría con
 * `409 COFFEE_SHOP_SLUG_TAKEN`).
 *
 * La edición sigue siendo un formulario de una sola página. El `status` sólo
 * se renderiza y se envía cuando `canManageStatus` es true (SUPERADMIN): un
 * OWNER que lo mandara recibiría `403 STATUS_REQUIRES_SUPERADMIN`. El backend
 * es la autoridad final: un `400` de campo marca el input y un error de dominio
 * se imprime arriba del footer sin cerrar el modal.
 */
export const CoffeeShopFormModal: React.FC<CoffeeShopFormModalProps> = ({
  isOpen,
  onClose,
  onCreate,
  onCreated,
  coffeeShop = null,
  onUpdate,
  canManageStatus = false,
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
  const [coverUrl, setCoverUrl] = useState(existing?.coverUrl ?? '');
  const [status, setStatus] = useState<CoffeeShopStatus>(
    existing?.status ?? 'DRAFT',
  );

  const [step, setStep] = useState<CoffeeShopWizardStep>(1);
  const [hours, setHours] = useState<OpeningHoursDraft>(() =>
    buildOpeningHoursDraft([]),
  );
  const [menuItems, setMenuItems] = useState<CoffeeShopWizardMenuItem[]>([]);
  const [menuFormOpen, setMenuFormOpen] = useState(false);
  const menuKeyRef = useRef(0);
  const [progress, setProgress] = useState<CoffeeShopWizardProgress>(
    INITIAL_WIZARD_PROGRESS,
  );

  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [categoriesReloadKey, setCategoriesReloadKey] = useState(0);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting && !menuFormOpen) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, submitting, menuFormOpen]);

  useEffect(() => {
    if (!isOpen || isEdit) return;
    let cancelled = false;

    void (async () => {
      setCategoriesLoading(true);
      setCategoriesError(null);
      try {
        const list = await coffeeShopsService.listCategories();
        if (cancelled) return;
        setCategories(list);
        setCategoriesError(null);
      } catch (error) {
        if (cancelled) return;
        setCategories([]);
        setCategoriesError(coffeeShopsErrorMessage(error));
      } finally {
        if (!cancelled) setCategoriesLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, isEdit, categoriesReloadKey]);

  if (!isOpen) return null;

  const applyRequestError = (error: unknown, withFieldErrors = true) => {
    setSubmitError(coffeeShopsErrorMessage(error));
    if (withFieldErrors && error instanceof CoffeeShopsApiError) {
      const nextErrors: FieldErrors = {};
      for (const [field, message] of Object.entries(error.fieldErrors)) {
        if (FIELD_NAMES.includes(field as FieldName)) {
          nextErrors[field as FieldName] = message;
        }
      }
      setFieldErrors(nextErrors);
    }
  };

  const buildRawBase = () => ({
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
    coverUrl,
    ...(canManageStatus ? { status } : {}),
  });

  const parseBasePayload = ():
    | CreateCoffeeShopPayload
    | UpdateCoffeeShopPayload
    | null => {
    const raw = buildRawBase();
    const parsed = isEdit
      ? updateCoffeeShopPayloadSchema.safeParse(raw)
      : createCoffeeShopPayloadSchema.safeParse(raw);

    if (!parsed.success) {
      setFieldErrors(issuesToFieldErrors(parsed.error.issues));
      return null;
    }

    // Los opcionales vacíos no viajan: el DTO del backend valida la forma
    // exacta y un string vacío no es un dato, es la ausencia del dato.
    const payload = { ...parsed.data } as CreateCoffeeShopPayload &
      UpdateCoffeeShopPayload;
    for (const field of OPTIONAL_FIELDS) {
      if (!payload[field]) delete payload[field];
    }
    return payload;
  };

  const handleStepOneNext = () => {
    setSubmitError(null);
    setFieldErrors({});
    if (!parseBasePayload()) return;
    setStep(2);
  };

  const handleStepTwoNext = () => {
    const collection = collectOpeningHours(hours);
    if (!collection.ok) {
      setSubmitError(collection.error);
      return;
    }
    setSubmitError(null);
    setStep(3);
  };

  const handleBack = () => {
    if (submitting) return;
    setSubmitError(null);
    setFieldErrors({});
    if (step === 3) {
      setStep(2);
      return;
    }
    if (step === 2 && progress.createdId === null) {
      setStep(1);
    }
  };

  const handleHoursChange = (
    dayOfWeek: number,
    patch: Partial<{ open: string; close: string }>,
  ) => {
    setHours((current) => ({
      ...current,
      [dayOfWeek]: {
        open: current[dayOfWeek]?.open ?? '',
        close: current[dayOfWeek]?.close ?? '',
        ...patch,
      },
    }));
    setSubmitError(null);
    setProgress((current) =>
      current.hoursSaved ? { ...current, hoursSaved: false } : current,
    );
  };

  const handleAddMenuItem = (payload: CreateMenuItemPayload) => {
    menuKeyRef.current += 1;
    const key = `menu-draft-${menuKeyRef.current}`;
    setMenuItems((current) => [...current, { key, payload }]);
    setSubmitError(null);
  };

  const handleRemoveMenuItem = (key: string) => {
    setMenuItems((current) => current.filter((item) => item.key !== key));
    setSubmitError(null);
  };

  const submitEdit = async () => {
    setSubmitError(null);
    setFieldErrors({});
    const payload = parseBasePayload();
    if (!payload) return;

    setSubmitting(true);
    try {
      if (!onUpdate || !existing) {
        throw new Error('No se configuró el guardado de la edición.');
      }
      await onUpdate(payload as UpdateCoffeeShopPayload);
      setSubmitting(false);
      onClose();
    } catch (error) {
      setSubmitting(false);
      applyRequestError(error);
    }
  };

  const submitCreate = async () => {
    setSubmitError(null);
    setFieldErrors({});

    const basePayload = parseBasePayload();
    if (!basePayload) {
      setStep(1);
      return;
    }

    const collection = collectOpeningHours(hours);
    if (!collection.ok) {
      setSubmitError(collection.error);
      setStep(2);
      return;
    }

    if (!onCreate) {
      setSubmitError('No se configuró el alta de la cafetería.');
      return;
    }

    setSubmitting(true);
    const result = await submitCoffeeShopWizard({
      basePayload: basePayload as CreateCoffeeShopPayload,
      hours: collection.payload,
      menuItems,
      progress,
      actions: {
        createCoffeeShop: (payload) => onCreate(payload),
        saveOpeningHours: async (id, payload) => {
          await coffeeShopsService.replaceOpeningHours(id, payload);
        },
        createMenuItem: async (id, payload) => {
          await coffeeShopsService.createMenuItem(id, payload);
        },
      },
      onProgress: setProgress,
    });
    setProgress(result.progress);
    setSubmitting(false);

    if (result.error) {
      if (result.progress.createdId === null) {
        setStep(1);
        applyRequestError(result.error);
      } else {
        setSubmitError(coffeeShopsErrorMessage(result.error));
      }
      return;
    }

    onCreated?.();
    onClose();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    if (isEdit) {
      await submitEdit();
      return;
    }
    if (step === 1) {
      handleStepOneNext();
      return;
    }
    if (step === 2) {
      handleStepTwoNext();
      return;
    }
    await submitCreate();
  };

  const baseFields = (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="coffee-shop-name" className={LABEL_CLASS}>
            Nombre
          </label>
          <input
            id="coffee-shop-name"
            name="name"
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
            name="slug"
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

      {canManageStatus && (
        <div>
          <label htmlFor="coffee-shop-status" className={LABEL_CLASS}>
            Estado
          </label>
          <select
            id="coffee-shop-status"
            name="status"
            value={status}
            onChange={(event) =>
              setStatus(event.target.value as CoffeeShopStatus)
            }
            aria-invalid={Boolean(fieldErrors.status)}
            style={invalidStyle(Boolean(fieldErrors.status))}
            className={`${INPUT_CLASS} mt-1`}
          >
            {STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {coffeeShopStatusLabels[option]}
              </option>
            ))}
          </select>
          <FieldMessage message={fieldErrors.status} />
        </div>
      )}

      <div>
        <label htmlFor="coffee-shop-address" className={LABEL_CLASS}>
          Dirección
        </label>
        <input
          id="coffee-shop-address"
          name="address"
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
          name="neighborhood"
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
            name="latitude"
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
            name="longitude"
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
            name="phone"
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
            name="whatsapp"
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
          name="instagram"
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
        <label htmlFor="coffee-shop-cover-url" className={LABEL_CLASS}>
          URL de portada
        </label>
        <input
          id="coffee-shop-cover-url"
          name="coverUrl"
          type="url"
          value={coverUrl}
          onChange={(event) => setCoverUrl(event.target.value)}
          autoComplete="off"
          placeholder="https://cdn.cofi.bo/portada.jpg"
          aria-invalid={Boolean(fieldErrors.coverUrl)}
          style={invalidStyle(Boolean(fieldErrors.coverUrl))}
          className={`${INPUT_CLASS} mt-1`}
        />
        <FieldMessage message={fieldErrors.coverUrl} />
      </div>

      <div>
        <label htmlFor="coffee-shop-description" className={LABEL_CLASS}>
          Descripción
        </label>
        <textarea
          id="coffee-shop-description"
          name="description"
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
    </>
  );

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
        className={`w-full ${
          isEdit ? 'max-w-[520px]' : 'max-w-[720px]'
        } rounded-lg brutal-border bg-white p-5 shadow-brutal-lg sm:p-6`}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="font-display text-[11px] font-bold uppercase tracking-[0.06em] text-deep-mocha">
              {isEdit ? 'Editar cafetería' : `Nueva cafetería · Paso ${step} de 3`}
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

        {!isEdit && (
          <div className="mb-5">
            <CoffeeShopWizardIndicator currentStep={step} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {isEdit ? (
            baseFields
          ) : (
            <>
              {step === 1 && baseFields}
              {step === 2 && (
                <CoffeeShopWizardHoursStep
                  hours={hours}
                  onChange={handleHoursChange}
                  disabled={submitting}
                />
              )}
              {step === 3 && (
                <CoffeeShopWizardMenuStep
                  items={menuItems}
                  categories={categories}
                  categoriesLoading={categoriesLoading}
                  categoriesError={categoriesError}
                  onRetryCategories={() =>
                    setCategoriesReloadKey((value) => value + 1)
                  }
                  onOpenAddItem={() => setMenuFormOpen(true)}
                  onRemoveItem={handleRemoveMenuItem}
                  disabled={submitting}
                />
              )}
            </>
          )}

          {!isEdit && progress.createdId !== null && (
            <p
              role="status"
              className="rounded-lg border-2 border-dashed border-espresso-ink/30 bg-surface px-3 py-2 font-[family-name:var(--font-dm-sans)] text-xs font-semibold text-deep-mocha"
            >
              La cafetería ya fue creada. Reintentá sólo los pasos pendientes.
            </p>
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

          {isEdit ? (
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
                {submitting ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </div>
          ) : (
            <CoffeeShopWizardFooter
              step={step}
              submitting={submitting}
              retrying={progress.createdId !== null}
              onCancel={onClose}
              onBack={handleBack}
              backDisabled={step === 2 && progress.createdId !== null}
            />
          )}
        </form>

        {!isEdit && menuFormOpen && (
          <MenuItemFormModal
            key="wizard-menu-item-form"
            isOpen={menuFormOpen}
            item={null}
            categories={categories}
            onClose={() => setMenuFormOpen(false)}
            onCreate={async (payload) => {
              handleAddMenuItem(payload);
            }}
            onUpdate={async () => undefined}
          />
        )}
      </div>
    </div>
  );
};
