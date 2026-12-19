# ODD: admin-users

Módulo de usuarios fullstack para el panel: API `/api/v1/admin/users` y pantalla `/admin/users`
con el estilo Coffee-Brutalism de `cofi-rutas-frontend/app/home/page.tsx`.
Branch: `feat/home-lucide-dev-users`. Runners: `pnpm test:unit` y `pnpm test:db` (backend, dentro
de `cofi_backend`), `pnpm test` (frontend, dentro de `cofi_frontend`).

## Specs

S1: "empezaremos todo el modulo de usuarios, donde quiero que hagas todo el fullstack". Entrega:
módulo backend `cofi-ruta-backend/src/users/` registrado en `app.module.ts`, y pantalla
`cofi-rutas-frontend/app/admin/users/page.tsx` alcanzable desde el ítem `Users` del sidebar
(`SuperadminSidebar.tsx` NAV_ITEMS, hoy apunta a `/dashboard/users`, que no existe).

S2: "la primera opcion pero incluye tambien filtrado" — listar con búsqueda y filtros, crear,
editar (nombre, rol, estado) y desactivar. **No hay borrado físico**: desactivar es
`isActive = false`. El listado filtra por `search` (email o nombre, case-insensitive), `role`
(`USER` | `SUPERADMIN`) y `isActive` (`true` | `false`), y pagina con `page`/`limit`.

S3: "Solo rol de cuenta (USER/SUPERADMIN)". La pantalla no toca membresías de comercio; las
`MerchantStaff` siguen siendo dominio de `merchants/staff`.

S4: "El admin define la contrase–a inicial". `POST` exige `password` (mínimo 8 caracteres) y crea
la credencial como `Account` con `providerId: 'credential'` y hash bcrypt costo 12, igual que el
seed.

S5: "Solo SUPERADMIN (recomendado)". Toda ruta de `/api/v1/admin/users` lleva
`@UseGuards(JwtAuthGuard, RolesGuard)` y `@Roles('SUPERADMIN')`: `USER`, `OWNER`, `MANAGER` y
`STAFF` reciben 403.

S6: Invariantes del módulo, con el mismo formato de error que `merchants` (`DomainException` con
`{statusCode, code, message}`):
- `POST` con email ya existente → `409 USER_EMAIL_TAKEN`.
- `PATCH` sobre un id inexistente → `404 USER_NOT_FOUND`.
- `PATCH` que dejaría al sistema sin ningún `SUPERADMIN` activo → `409 LAST_SUPERADMIN_PROTECTED`.
- `PATCH` sobre la propia cuenta que la desactive o le quite `SUPERADMIN` →
  `409 CANNOT_MODIFY_SELF`.
- Body inválido (email, rol fuera del enum, password corta, `limit` fuera de rango) → `400` con
  `errors: [{ field, message }]` vía `ZodValidationPipe`.

S7: "el diseño siempre debe ir de acuerdo a @cofi-rutas-frontend/app/home/page.tsx el mismo estilo
no se si esta conectado a @DESIGN.md si no esta entonces edita el design y haz el diseño todo el
crud". `DESIGN.md` gana las secciones `Admin Data Tables (Panel)`, `Modals & Forms` y
`Search, Filters & Pagination`; la pantalla se construye con esos tokens (`brutal-border`,
`shadow-brutal*`, `bg-cream-bg`, `bg-crema-gold`, `text-espresso-ink`, `font-display`,
`lucide-react`) y nada de datos locales.

S8: "conecta el frontend con el backend para que guarde datos y demas". La pantalla lee y escribe
por la API (`src/services/users.service.ts`), con estados de carga, vacío y error. Sin arrays
mock en el componente.

S9: "para desactivar no existe el modal incluilo". Desactivar se confirma en un modal propio
(`DeactivateUserModal`), nunca en el diálogo nativo del navegador: nombra la cuenta, dice que no
se borra la fila, y el botón de confirmar usa el estilo Accent (terracotta) según `DESIGN.md`,
"Destructive Confirmation".

### Contrato de API

| Método | Ruta | Body / Query | Respuesta |
|---|---|---|---|
| GET | `/api/v1/admin/users` | `search?`, `role?`, `isActive?`, `page?` (default 1), `limit?` (default 20, máx 100) | `200 { data: UserRow[], total, page, limit }` |
| POST | `/api/v1/admin/users` | `{ email, fullName, role, password }` | `201 UserRow` |
| PATCH | `/api/v1/admin/users/:id` | `{ fullName?, role?, isActive? }` | `200 UserRow` |

`UserRow = { id, email, fullName, role, isActive, createdAt }`. El email se normaliza a minúsculas
y sin espacios en los extremos.

## Tasks

| ID | Specs | Ruta | Alcance | Commit |
|----|-------|------|---------|--------|
| T1 | S1, S2, S4, S5, S6 | `cofi-ruta-backend/src/users/`, `app.module.ts` | Módulo, controller, service, DTOs Zod y errores de dominio. | `b6f030d` |
| T2 | S5, S6 | `cofi-ruta-backend/src/users/*.spec.ts`, `test/db/users.spec.ts` | Specs unitarios (servicio y controller) y de DB, con la matriz de roles. | `b6f030d` |
| T3 | S7 | `DESIGN.md` | Secciones de tabla admin, modales y filtros. | `bb0b8cc` |
| T4 | S8 | `cofi-rutas-frontend/src/services/users.service.ts`, `src/types/users.ts` | Cliente HTTP con `credentials: 'include'`, esquemas Zod y tipos. | `6aee2d6` |
| T5 | S1, S2, S3, S7, S8 | `app/admin/users/page.tsx`, `src/components/dashboard/`, `SuperadminSidebar.tsx` | Pantalla con tabla, búsqueda, filtros, paginación y modal de alta/edición; el ítem Users del sidebar apunta a `/admin/users`. | `6aee2d6` |
| T6 | S5, S6, S8 | — | Matriz de roles por HTTP real contra el stack y verificación de punta a punta. | `_pendiente_` → ver L5 |
| T7 | S9 | `src/components/dashboard/DeactivateUserModal.tsx`, `AdminUsersScreen.tsx`, `DESIGN.md` | Modal de confirmación de baja con su spec. | este commit |

## Fuera de alcance

- Borrado físico de usuarios y reset de contraseña desde el panel.
- Membresías de comercio (`MerchantStaff`) en esta pantalla.
- Los otros ítems del sidebar (`/dashboard/*`) siguen apuntando a rutas inexistentes.
- Estilo visual del resto del panel `/admin`: esta tarea sólo viste el módulo de usuarios.

## Log

### L1 (verbatim, 2026-12-19)

"vale entre con la cuenta de superadmin, ahora ya ando en /admin. Antes de arreglar la parte visual primero veremos si funciona. 
1. empezaremos todo el modulo de usuarios, donde quiero que hagas todo el fullstack el diseño siempre debe ir de acuerdo a @cofi-rutas-frontend/app/home/page.tsx el mismo estilo no se si esta conectado a @DESIGN.md si no esta entonces edita el design y haz el diseño todo el crud.
2. conecta el frontend con el backend para que guarde datos y demas."

### L2 (verbatim, respuestas del dueño)

"1. la primera opcion pero incluye tambien filtrado"
"2. Solo rol de cuenta (USER/SUPERADMIN)"
"3. El admin define la contrase–a inicial"
"4. Solo SUPERADMIN (recomendado)"

### L3 (evidencia del árbol, 2026-12-19)

- Convenciones: módulo `merchants` como exemplar (module/controller/service/errors/dto/spec,
  `DomainException`, `ZodValidationPipe`, registro en `app.module.ts:17-18`); roles con
  `@UseGuards(JwtAuthGuard, RolesGuard)` + `@Roles('SUPERADMIN')` como en
  `panel-access.controller.ts:48-50`.
- No existe ningún endpoint de usuarios: los controllers son `merchants`, `cafes`, `groups`,
  `pairing`, `panel-access`, `auth` y root.
- Frontend: `app/admin/page.tsx` es la única página bajo `app/admin/`; el sidebar apunta a
  `/dashboard/*`; no hay servicio ni tipos de usuarios; `panel-access.ts` es el único fetch con
  `credentials: 'include'`.
- `DESIGN.md` no tenía spec de tabla admin, modal ni formularios.
- Tests de DB: `test/jest-db.json` sobre `test/db/*.spec.ts`, `truncateAll` entre casos,
  `DATABASE_URL_TEST` obligatoria.

### L4 (evidencia de ejecución, 2026-12-19)

- Backend: `pnpm test:unit` 178/178 y `pnpm test:db` 77/77 (52 unitarios y 17 de DB nuevos), con la
  suite completa re-corrida. `DATABASE_URL_TEST` no vive en el contenedor: el spec deriva
  `cofi_rutas_db_test` desde el `DATABASE_URL` propio (la base ya existía con las migraciones).
- Frontend: `pnpm test` 37/37 (8 archivos), `tsc --noEmit` limpio, `pnpm lint` 0 errores y 54
  warnings preexistentes.
- `/admin/users` sin cookie responde 307 a `/login`; el chequeo de cookie del servidor s—lo corta el
  primer render an—nimo y el gate del cliente (`useAuth` + `panel-access` + `resolvePanelAccess`)
  sigue siendo el que autoriza.
- El servicio omite los filtros vac—os al armar la query, as— que el schema estricto del backend
  nunca recibe un valor en blanco.
- T6 (matriz por HTTP real) queda pendiente: el `TEST_USER_PASSWORD` del `.env` ya no es el que us—
  el worker para sembrar, y el agente no puede leer ese archivo.

### L5 (matriz por HTTP real, 2026-12-19)

Con el `TEST_USER_PASSWORD` que pasó el dueño, contra `http://localhost:3001/api/v1`:

- `GET /admin/users`: `test-superadmin` 200; `test-owner`, `test-manager`, `test-staff` y `test-user`
  403. `GET http://localhost:3000/admin/users` con la cookie del superadmin: 200; sin cookie: 307.
- `POST /admin/users`: 201, con el email normalizado (`  ZZ-VERIF-…@…  ` → minúsculas sin espacios);
  duplicado → `409 USER_EMAIL_TAKEN`; password corta → `400` con
  `errors: [{ field: 'password', message: 'La contraseña debe tener al menos 8 caracteres' }]`.
- `PATCH /admin/users/:id`: renombrar y desactivar (200, `isActive: false`); id inexistente →
  `404 USER_NOT_FOUND`; sobre la propia cuenta → `409 CANNOT_MODIFY_SELF` tanto al desactivarse como
  al quitarse `SUPERADMIN`.
- Filtros y paginación: `role=SUPERADMIN` → 2; `isActive=false` → el usuario de prueba; `search=verif`
  → 1; `limit=2&page=2` → 2 filas de 9. `role=NOPE` y `role=` (vacío) → `400` con `field: 'role'`,
  como pide el schema estricto (el servicio del frontend omite los filtros vacíos).
- `LAST_SUPERADMIN_PROTECTED` no se probó en vivo — quitarlo exigiría degradar al único superadmin
  activo y dejarlo fuera del panel; lo cubre el spec de DB con el test de barrera ×20.
- El usuario temporal del POST se borró de la base: el listado volvió a 8 cuentas.

### L6 (verbatim, 2026-12-19)

"para desactivar no existe el modal incluilo"

### L7 (evidencia de L6, 2026-12-19)

- `handleDeactivate` en `AdminUsersScreen.tsx` usaba `window.confirm`; se reemplazó por
  `DeactivateUserModal`, montado junto al `UserFormModal`.
- RED: `DeactivateUserModal.spec.tsx` falló con `Cannot find package
  '@/services/users.service'` — el repo no tiene alias de vitest, así que el componente importa con
  rutas relativas.
- El lint rechazó `setState` sincrónico dentro del cuerpo de un `useEffect`; el reset del error
  pasó a los manejadores de cierre.
- GREEN: 9 archivos / 42 tests, `tsc --noEmit` limpio, `lint` 0 errores.
