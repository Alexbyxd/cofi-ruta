import { z } from 'zod';

const coffeeShopStatusSchema = z.enum(['DRAFT', 'ACTIVE', 'SUSPENDED'], {
  error: 'status debe ser DRAFT, ACTIVE o SUSPENDED',
});

/**
 * Acepta coordenadas como número JSON o como texto del formulario, pero
 * rechaza cadenas vacías (un `coerce` directo las convertiría en 0).
 */
function coordinateSchema(label: string, min: number, max: number) {
  return z.preprocess(
    (value) => {
      if (typeof value === 'string') {
        const trimmed = value.trim();
        return trimmed === '' ? undefined : Number(trimmed);
      }
      return value;
    },
    z
      .number(`${label} debe ser un número`)
      .finite(`${label} debe ser un número válido`)
      .min(min, `${label} debe estar entre ${min} y ${max}`)
      .max(max, `${label} debe estar entre ${min} y ${max}`),
  );
}

function priceSchema() {
  return z.preprocess(
    (value) => {
      if (typeof value === 'string') {
        const trimmed = value.trim();
        return trimmed === '' ? undefined : Number(trimmed);
      }
      return value;
    },
    z
      .number('price debe ser un número')
      .finite('price debe ser un número válido')
      .min(0, 'price debe ser mayor o igual a 0')
      .max(99999999.99, 'price excede el máximo permitido'),
  );
}

const latitudeSchema = coordinateSchema('latitude', -90, 90);
const longitudeSchema = coordinateSchema('longitude', -180, 180);
const priceField = priceSchema();

const nameSchema = z
  .string('El nombre es obligatorio')
  .trim()
  .min(1, 'El nombre es obligatorio')
  .max(200, 'El nombre es demasiado largo');

const slugSchema = z
  .string('El slug es obligatorio')
  .trim()
  .min(1, 'El slug es obligatorio')
  .max(120, 'El slug es demasiado largo');

const addressSchema = z
  .string('La dirección es obligatoria')
  .trim()
  .min(1, 'La dirección es obligatoria')
  .max(300, 'La dirección es demasiado larga');

const optionalText = (max: number) =>
  z.string().trim().max(max).nullable().optional();

export const createCoffeeShopSchema = z
  .object({
    name: nameSchema,
    slug: slugSchema,
    coverUrl: optionalText(500),
    description: optionalText(5000),
    address: addressSchema,
    neighborhood: optionalText(120),
    latitude: latitudeSchema,
    longitude: longitudeSchema,
    phone: optionalText(60),
    whatsapp: optionalText(60),
    instagram: optionalText(120),
    status: coffeeShopStatusSchema.optional(),
  })
  .strict();

export type CreateCoffeeShopDto = z.infer<typeof createCoffeeShopSchema>;

export const updateCoffeeShopSchema = z
  .object({
    name: nameSchema.optional(),
    slug: slugSchema.optional(),
    coverUrl: optionalText(500),
    description: optionalText(5000),
    address: addressSchema.optional(),
    neighborhood: optionalText(120),
    latitude: latitudeSchema.optional(),
    longitude: longitudeSchema.optional(),
    phone: optionalText(60),
    whatsapp: optionalText(60),
    instagram: optionalText(120),
    status: coffeeShopStatusSchema.optional(),
  })
  .strict();

export type UpdateCoffeeShopDto = z.infer<typeof updateCoffeeShopSchema>;

export const listCoffeeShopsQuerySchema = z
  .object({
    search: z.string().trim().max(120, 'search es demasiado largo').optional(),
    status: coffeeShopStatusSchema.optional(),
    page: z.coerce
      .number('page debe ser un número')
      .int('page debe ser entero')
      .min(1, 'page debe ser mayor o igual a 1')
      .default(1),
    limit: z.coerce
      .number('limit debe ser un número')
      .int('limit debe ser entero')
      .min(1, 'limit debe ser mayor o igual a 1')
      .max(100, 'limit admite como máximo 100')
      .default(20),
  })
  .strict();

export type ListCoffeeShopsQueryDto = z.infer<
  typeof listCoffeeShopsQuerySchema
>;

const hhmmSchema = z
  .string('La hora es obligatoria')
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'La hora debe tener formato HH:MM (24h)');

export const openingHourInputSchema = z
  .object({
    dayOfWeek: z
      .number('dayOfWeek debe ser un número')
      .int('dayOfWeek debe ser entero')
      .min(1, 'dayOfWeek debe estar entre 1 y 7')
      .max(7, 'dayOfWeek debe estar entre 1 y 7'),
    open: hhmmSchema,
    close: hhmmSchema,
  })
  .strict();

export const openingHoursSchema = z
  .object({
    hours: z.array(openingHourInputSchema),
  })
  .strict();

export type ReplaceOpeningHoursDto = z.infer<typeof openingHoursSchema>;

const categoryIdSchema = z
  .string('La categoría es obligatoria')
  .trim()
  .min(1, 'La categoría es obligatoria');

export const createMenuItemSchema = z
  .object({
    categoryId: categoryIdSchema,
    name: nameSchema,
    description: optionalText(5000),
    price: priceField,
    isAvailable: z.boolean('isAvailable debe ser booleano').optional(),
    isFeatured: z.boolean('isFeatured debe ser booleano').optional(),
    sortOrder: z
      .number('sortOrder debe ser un número')
      .int('sortOrder debe ser entero')
      .optional(),
  })
  .strict();

export type CreateMenuItemDto = z.infer<typeof createMenuItemSchema>;

export const updateMenuItemSchema = z
  .object({
    categoryId: categoryIdSchema.optional(),
    name: nameSchema.optional(),
    description: optionalText(5000),
    price: priceField.optional(),
    isAvailable: z.boolean('isAvailable debe ser booleano').optional(),
    isFeatured: z.boolean('isFeatured debe ser booleano').optional(),
    sortOrder: z
      .number('sortOrder debe ser un número')
      .int('sortOrder debe ser entero')
      .optional(),
  })
  .strict();

export type UpdateMenuItemDto = z.infer<typeof updateMenuItemSchema>;
