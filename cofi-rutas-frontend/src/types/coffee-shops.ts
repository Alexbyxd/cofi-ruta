import { z } from 'zod';

/**
 * Contrato del módulo de cafeterías del panel
 * (`/api/v1/admin/coffee-shops`, `/api/v1/admin/categories`) y del staff de un
 * comercio (`/api/v1/merchants/:coffeeShopId/staff`).
 *
 * Sincronizado con `odd/tasks/admin-cafeterias.md` ("Contrato de API") y con el
 * DTO Zod del backend: los errores de validación llegan como
 * `400 { errors: [{ field, message }] }`.
 */
export const coffeeShopStatusSchema = z.enum(['DRAFT', 'ACTIVE', 'SUSPENDED']);

export type CoffeeShopStatus = z.infer<typeof coffeeShopStatusSchema>;

/** Etiquetas del panel para el estado de una cafetería. */
export const coffeeShopStatusLabels: Record<CoffeeShopStatus, string> = {
  DRAFT: 'Borrador',
  ACTIVE: 'Activa',
  SUSPENDED: 'Suspendida',
};

export const merchantRoleSchema = z.enum(['OWNER', 'MANAGER', 'STAFF']);

export type MerchantRole = z.infer<typeof merchantRoleSchema>;

/**
 * Roles que se pueden asignar desde la ficha (S3): `OWNER` no es asignable, el
 * backend lo rechaza con `MERCHANT_ROLE_NOT_ASSIGNABLE`.
 */
export const assignableMerchantRoleSchema = z.enum(['MANAGER', 'STAFF'], {
  error: 'El rol debe ser MANAGER o STAFF',
});

export type AssignableMerchantRole = z.infer<
  typeof assignableMerchantRoleSchema
>;

/**
 * `latitude`, `longitude` y `price` son `Decimal` en Prisma: el backend puede
 * serializarlos como string ("-17.966667") o como número. La UI acepta ambos y
 * normaliza al mostrarlos o editarlos.
 */
export const decimalValueSchema = z.union([z.number(), z.string()]);

export type DecimalValue = z.infer<typeof decimalValueSchema>;

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export const openingHourSchema = z.object({
  dayOfWeek: z.number().int().min(1).max(7),
  open: z.string(),
  close: z.string(),
});

export type OpeningHour = z.infer<typeof openingHourSchema>;

export const openingHourPayloadSchema = openingHourSchema.extend({
  dayOfWeek: z
    .number('El día debe ser un número entre 1 y 7')
    .int()
    .min(1, 'El día debe estar entre 1 (lunes) y 7 (domingo)')
    .max(7, 'El día debe estar entre 1 (lunes) y 7 (domingo)'),
  open: z.string().regex(TIME_PATTERN, 'La hora de apertura debe ser HH:MM (24h)'),
  close: z.string().regex(TIME_PATTERN, 'La hora de cierre debe ser HH:MM (24h)'),
});

export type OpeningHourPayload = z.infer<typeof openingHourPayloadSchema>;

export const openingHoursPayloadSchema = z.object({
  hours: z.array(openingHourPayloadSchema),
});

export type OpeningHoursPayload = z.infer<typeof openingHoursPayloadSchema>;

export const coffeeShopRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  address: z.string(),
  neighborhood: z.string().nullable().optional(),
  coverUrl: z.string().nullable().optional(),
  status: coffeeShopStatusSchema,
  latitude: decimalValueSchema,
  longitude: decimalValueSchema,
  staffCount: z.number(),
  menuCount: z.number().optional(),
  createdAt: z.string(),
});

export type CoffeeShopRow = z.infer<typeof coffeeShopRowSchema>;

export const menuItemRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
  price: decimalValueSchema,
  categoryId: z.string(),
  categoryName: z.string(),
  isAvailable: z.boolean(),
  isFeatured: z.boolean(),
  sortOrder: z.number(),
  archivedAt: z.string().nullable().optional(),
});

export type MenuItemRow = z.infer<typeof menuItemRowSchema>;

export const coffeeShopDetailSchema = coffeeShopRowSchema.extend({
  description: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  whatsapp: z.string().nullable().optional(),
  instagram: z.string().nullable().optional(),
  openingHours: z.array(openingHourSchema),
  menu: z.array(menuItemRowSchema),
});

export type CoffeeShopDetail = z.infer<typeof coffeeShopDetailSchema>;

export const coffeeShopCountsSchema = z.object({
  total: z.number(),
  active: z.number(),
  draft: z.number(),
  suspended: z.number(),
  staff: z.number(),
  menuItems: z.number(),
});

export type CoffeeShopCounts = z.infer<typeof coffeeShopCountsSchema>;

export const coffeeShopsListResponseSchema = z.object({
  data: z.array(coffeeShopRowSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
  counts: coffeeShopCountsSchema,
});

export type CoffeeShopsListResponse = z.infer<
  typeof coffeeShopsListResponseSchema
>;

export const categoryRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
});

export type CategoryRow = z.infer<typeof categoryRowSchema>;

export const categoriesListResponseSchema = z.object({
  data: z.array(categoryRowSchema),
});

export type CategoriesListResponse = z.infer<
  typeof categoriesListResponseSchema
>;

const optionalText = z.string().trim().optional();

const optionalUrl = z.preprocess(
  (value) => (typeof value === 'string' ? value.trim() : value),
  z
    .string()
    .max(500, 'La URL de portada no puede superar los 500 caracteres')
    .refine(
      (value) => value === '' || z.url().safeParse(value).success,
      'Ingresá una URL de portada válida',
    )
    .optional(),
);

const slugSchema = z
  .string()
  .trim()
  .min(2, 'Ingresá un slug (mínimo 2 caracteres)')
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'El slug usa minúsculas, números y guiones (sin espacios)',
  );

const latitudeSchema = z
  .number('Ingresá una latitud válida')
  .min(-90, 'La latitud debe estar entre -90 y 90')
  .max(90, 'La latitud debe estar entre -90 y 90');

const longitudeSchema = z
  .number('Ingresá una longitud válida')
  .min(-180, 'La longitud debe estar entre -180 y 180')
  .max(180, 'La longitud debe estar entre -180 y 180');

export const createCoffeeShopPayloadSchema = z.object({
  name: z.string().trim().min(2, 'Ingresá el nombre (mínimo 2 caracteres)'),
  slug: slugSchema,
  description: optionalText,
  address: z.string().trim().min(3, 'Ingresá la dirección'),
  neighborhood: optionalText,
  latitude: latitudeSchema,
  longitude: longitudeSchema,
  phone: optionalText,
  whatsapp: optionalText,
  instagram: optionalText,
  coverUrl: optionalUrl,
  status: coffeeShopStatusSchema.optional(),
});

export type CreateCoffeeShopPayload = z.infer<
  typeof createCoffeeShopPayloadSchema
>;

export const updateCoffeeShopPayloadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Ingresá el nombre (mínimo 2 caracteres)')
    .optional(),
  slug: slugSchema.optional(),
  description: optionalText,
  address: z.string().trim().min(3, 'Ingresá la dirección').optional(),
  neighborhood: optionalText,
  latitude: latitudeSchema.optional(),
  longitude: longitudeSchema.optional(),
  phone: optionalText,
  whatsapp: optionalText,
  instagram: optionalText,
  coverUrl: optionalUrl,
  status: coffeeShopStatusSchema.optional(),
});

export type UpdateCoffeeShopPayload = z.infer<
  typeof updateCoffeeShopPayloadSchema
>;

export const createMenuItemPayloadSchema = z.object({
  categoryId: z.string().trim().min(1, 'Elegí una categoría'),
  name: z.string().trim().min(1, 'Ingresá el nombre del ítem'),
  description: optionalText,
  price: z
    .number('Ingresá un precio válido')
    .min(0, 'El precio no puede ser negativo'),
  isAvailable: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  sortOrder: z.number('Ingresá un orden válido').int().optional(),
});

export type CreateMenuItemPayload = z.infer<
  typeof createMenuItemPayloadSchema
>;

export const updateMenuItemPayloadSchema = createMenuItemPayloadSchema.partial();

export type UpdateMenuItemPayload = z.infer<
  typeof updateMenuItemPayloadSchema
>;

export const staffMemberRowSchema = z.object({
  id: z.string(),
  userId: z.string(),
  coffeeShopId: z.string(),
  role: merchantRoleSchema,
  createdAt: z.string(),
  updatedAt: z.string().optional(),
  user: z.object({
    id: z.string(),
    email: z.string(),
    fullName: z.string(),
    avatarUrl: z.string().nullable().optional(),
  }),
});

export type StaffMemberRow = z.infer<typeof staffMemberRowSchema>;

export const staffListResponseSchema = z.object({
  data: z.array(staffMemberRowSchema),
});

export type StaffListResponse = z.infer<typeof staffListResponseSchema>;

export const createStaffPayloadSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email('Ingresá un correo electrónico válido')),
  role: assignableMerchantRoleSchema,
});

export type CreateStaffPayload = z.infer<typeof createStaffPayloadSchema>;

export const updateStaffPayloadSchema = z.object({
  role: assignableMerchantRoleSchema,
});

export type UpdateStaffPayload = z.infer<typeof updateStaffPayloadSchema>;

export const listCoffeeShopsQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: coffeeShopStatusSchema.optional(),
  page: z.number().int().min(1).optional(),
  limit: z.number().int().min(1).max(100).optional(),
});

export type CoffeeShopsListQuery = z.infer<typeof listCoffeeShopsQuerySchema>;
