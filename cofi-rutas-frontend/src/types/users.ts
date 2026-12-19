import { z } from 'zod';

/**
 * Contrato del módulo de usuarios del panel (`/api/v1/admin/users`).
 * Sincronizado con el DTO del backend: `UserRow` nunca expone credenciales.
 */
export const userRoleSchema = z.enum(['USER', 'SUPERADMIN']);

export type UserRole = z.infer<typeof userRoleSchema>;

export const userRowSchema = z.object({
  id: z.string(),
  email: z.string(),
  fullName: z.string(),
  role: userRoleSchema,
  isActive: z.boolean(),
  createdAt: z.string(),
});

export type UserRow = z.infer<typeof userRowSchema>;

export const usersListResponseSchema = z.object({
  data: z.array(userRowSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

export type UsersListResponse = z.infer<typeof usersListResponseSchema>;

export const createUserPayloadSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Ingresá un correo electrónico válido'),
  fullName: z
    .string()
    .trim()
    .min(2, 'Ingresá el nombre completo (mínimo 2 caracteres)'),
  role: userRoleSchema,
  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres'),
});

export type CreateUserPayload = z.infer<typeof createUserPayloadSchema>;

export const updateUserPayloadSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Ingresá el nombre completo (mínimo 2 caracteres)')
    .optional(),
  role: userRoleSchema.optional(),
  isActive: z.boolean().optional(),
});

export type UpdateUserPayload = z.infer<typeof updateUserPayloadSchema>;

/**
 * Forma de los filtros del listado. `search` matchea email o nombre,
 * `isActive` es booleano en la UI y se serializa como `true`/`false` en la URL.
 */
export const listUsersQuerySchema = z.object({
  search: z.string().trim().optional(),
  role: userRoleSchema.optional(),
  isActive: z.boolean().optional(),
  page: z.number().int().min(1).optional(),
  limit: z.number().int().min(1).max(100).optional(),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
