import { z } from 'zod';

/**
 * Normaliza el correo al mismo valor que guarda la base y que usa Better Auth
 * para iniciar sesión: sin espacios en los extremos y en minúsculas.
 *
 * Vive acá para que el borde de validación (`createUserSchema`) y el servicio
 * compartan una única definición en lugar de repetir el `trim().toLowerCase()`.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Roles de cuenta que el panel administra (`User.role`). */
export const userRoleSchema = z.enum(['USER', 'SUPERADMIN'], {
  error: 'El rol debe ser USER o SUPERADMIN',
});

/**
 * Better Auth exige `minPasswordLength: 8` y `maxPasswordLength: 128`
 * (ver `src/auth/better-auth/config.ts`): una contraseña fuera de ese rango no
 * podría iniciar sesión, así que el panel la rechaza al crearla.
 */
const passwordSchema = z
  .string('La contraseña es obligatoria')
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .max(128, 'La contraseña admite como máximo 128 caracteres');

const emailSchema = z
  .string('El correo es obligatorio')
  .transform(normalizeEmail)
  .pipe(z.email('El correo no es válido'));

const fullNameSchema = z
  .string('El nombre es obligatorio')
  .trim()
  .min(1, 'El nombre es obligatorio');

export const createUserSchema = z
  .object({
    email: emailSchema,
    fullName: fullNameSchema,
    role: userRoleSchema,
    password: passwordSchema,
  })
  .strict();

export type CreateUserDto = z.infer<typeof createUserSchema>;

export const updateUserSchema = z
  .object({
    fullName: fullNameSchema.optional(),
    role: userRoleSchema.optional(),
    isActive: z.boolean('isActive debe ser booleano').optional(),
  })
  .strict();

export type UpdateUserDto = z.infer<typeof updateUserSchema>;

export const listUsersQuerySchema = z
  .object({
    search: z.string().trim().max(120, 'search es demasiado largo').optional(),
    role: userRoleSchema.optional(),
    // El query HTTP siempre llega como texto: se acepta `true`/`false` y se
    // convierte al booleano que consume el servicio.
    isActive: z
      .enum(['true', 'false'], { error: 'isActive debe ser true o false' })
      .transform((value) => value === 'true')
      .optional(),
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

export type ListUsersQueryDto = z.infer<typeof listUsersQuerySchema>;
