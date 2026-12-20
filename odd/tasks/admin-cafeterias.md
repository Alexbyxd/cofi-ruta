# ODD: admin-cafeterias

Módulo fullstack de cafeterías con su staff: API `/api/v1/admin/coffee-shops` y pantallas
`/admin/coffee-shops` (listado) y `/admin/coffee-shops/[id]` (ficha con datos, horarios, menú y
staff).
Branch: `feat/admin-cafeterias` (desde `develop`). Runners: `pnpm test:unit` y `pnpm test:db`
(backend, dentro de `cofi_backend`), `pnpm test` (frontend, dentro de `cofi_frontend`).

## Specs

S1: "ahora haremos de cafeterias + staff en usuario". Entrega: módulo backend
`cofi-ruta-backend/src/coffee-shops/` registrado en `app.module.ts`, y en el frontend el listado y
la ficha, alcanzables desde el ítem `CoffeeShops` del sidebar (`SuperadminSidebar.tsx` NAV_ITEMS,
hoy apunta a `/dashboard/coffeeshops`, que no existe).

S2: "de hecho es base + horarios y menu ya que hicimos un scraping de cafeterias para sacar los
datos de prueba". La ficha administra:
- Datos base de `CoffeeShop`: `name`, `slug`, `description`, `address`, `neighborhood`,
  `latitude`, `longitude`, `phone`, `whatsapp`, `instagram`, `status`.
- Horarios (`OpeningHours`): `dayOfWeek` 1..7 con **1 = lunes y 7 = domingo** (ISO-8601, igual que
  los datos de `prisma/seed-data/cafes.json`), `open` y `close` en `HH:MM` (24h). Se guardan como
  set completo.
- Menú (`MenuItem`): `categoryId` (de `Category`, que es global), `name`, `description`, `price`,
  `isAvailable`, `isFeatured`, `sortOrder`. La baja de un ítem es lógica (`archivedAt`), porque
  `VisitItem` lo referencia.

S3: "Dentro de la ficha de la cafetería". La ficha muestra el staff del comercio y permite
agregar por email con rol `MANAGER` o `STAFF` (`OWNER` no es asignable), cambiar el rol y quitar.
Consume la API que ya existe: `GET/POST/PATCH/DELETE /api/v1/merchants/:coffeeShopId/staff`, con
sus códigos `409 LAST_OWNER_PROTECTED`, `400 MERCHANT_ROLE_NOT_ASSIGNABLE`,
`409 MERCHANT_STAFF_ALREADY_EXISTS`, `404 USER_NOT_FOUND`. No se toca esa API.

S4: "SUPERADMIN todo + OWNER su cafetería". `SUPERADMIN` lista, crea y edita cualquier cafetería.
Un `OWNER` ve en el listado solo sus cafeterías (filtrado por pertenencia, nunca por parámetro del
cliente), entra a la ficha de las suyas, edita sus datos y gestiona su staff y su menú/horarios.
Pedir la ficha de una cafetería ajena devuelve `403`; `MANAGER`, `STAFF` y `USER` quedan fuera
(`403`) de todo el módulo.

S5: "Suspender con cambio de estado (recomendado)". No hay borrado físico de cafeterías: la baja
es `status = SUSPENDED` (o `DRAFT`) con modal de confirmación, igual que el de usuarios. `POST` de
alta y el cambio de `status` son solo de `SUPERADMIN`: un `OWNER` que manda `status` en el `PATCH`
recibe `403 STATUS_REQUIRES_SUPERADMIN`.

S6: Diseño según `DESIGN.md` ("Admin Data Tables (Panel)", "Modals & Forms", "Search, Filters &
Pagination") y el estilo de `app/home/page.tsx`: `brutal-border`, `shadow-brutal*`, `bg-cream-bg`,
`bg-crema-gold`, `text-espresso-ink`, `font-display`, iconos de `lucide-react`.

S7: "conecta el frontend con el backend para que guarde datos" (heredado de `admin-users`). La UI
lee y escribe por la API, con estados de carga, vacío y error; sin arrays mock.

### Contrato de API

| Método | Ruta | Quién | Body / Query | Respuesta |
|---|---|---|---|---|
| GET | `/api/v1/admin/coffee-shops` | SUPERADMIN (todas) · OWNER (las suyas) | `search?`, `status?`, `page?` (1), `limit?` (20, máx 100) | `200 { data: CoffeeShopRow[], total, page, limit }` |
| GET | `/api/v1/admin/coffee-shops/:id` | SUPERADMIN · OWNER de esa cafetería | — | `200 CoffeeShopDetail` |
| POST | `/api/v1/admin/coffee-shops` | SUPERADMIN | `{ name, slug, description?, address, neighborhood?, latitude, longitude, phone?, whatsapp?, instagram?, status? }` | `201 CoffeeShopDetail` |
| PATCH | `/api/v1/admin/coffee-shops/:id` | SUPERADMIN · OWNER de esa cafetería | campos base opcionales; `status` solo SUPERADMIN | `200 CoffeeShopDetail` |
| PUT | `/api/v1/admin/coffee-shops/:id/opening-hours` | SUPERADMIN · OWNER de esa cafetería | `{ hours: [{ dayOfWeek, open, close }] }` | `200 CoffeeShopDetail` |
| GET | `/api/v1/admin/categories` | SUPERADMIN · OWNER | — | `200 { data: CategoryRow[] }` |
| POST | `/api/v1/admin/coffee-shops/:id/menu` | SUPERADMIN · OWNER de esa cafetería | `{ categoryId, name, description?, price, isAvailable?, isFeatured?, sortOrder? }` | `201 MenuItemRow` |
| PATCH | `/api/v1/admin/coffee-shops/:id/menu/:itemId` | SUPERADMIN · OWNER de esa cafetería | mismos campos, opcionales | `200 MenuItemRow` |
| DELETE | `/api/v1/admin/coffee-shops/:id/menu/:itemId` | SUPERADMIN · OWNER de esa cafetería | — | `200 MenuItemRow` con `archivedAt` |

`CoffeeShopRow = { id, name, slug, address, neighborhood, status, latitude, longitude, staffCount,
createdAt }`. `CoffeeShopDetail = CoffeeShopRow` más `description, phone, whatsapp, instagram,
openingHours: [{ dayOfWeek, open, close }], menu: MenuItemRow[]`. `MenuItemRow = { id, name,
description, price, categoryId, categoryName, isAvailable, isFeatured, sortOrder, archivedAt }`.
`CategoryRow = { id, name, slug }`.

Errores (`DomainException`, mismo formato que `merchants`): `404 COFFEE_SHOP_NOT_FOUND`,
`409 COFFEE_SHOP_SLUG_TAKEN`, `403 COFFEE_SHOP_FORBIDDEN` (cafetería ajena),
`403 STATUS_REQUIRES_SUPERADMIN`, `404 MENU_ITEM_NOT_FOUND`, `409 MENU_ITEM_NAME_TAKEN`
(el `@@unique([coffeeShopId, name])`), `400` con `errors[{field,message}]` por Zod. En horarios:
`400` si `dayOfWeek` está fuera de 1..7 o si `open`/`close` no son `HH:MM`.

## Tasks

| ID | Specs | Ruta | Alcance | Commit |
|----|-------|------|---------|--------|
| T1 | S1, S2, S4, S5 | `cofi-ruta-backend/src/coffee-shops/`, `app.module.ts` | Módulo, controller, service, DTOs Zod y errores de dominio: listado con scoping de OWNER, detalle, alta, edición y estado. | `8bb7ead` |
| T2 | S2 | `cofi-ruta-backend/src/coffee-shops/` | Horarios (PUT del set), categorías y CRUD de menú con baja lógica. | `8bb7ead` |
| T3 | S4, S5 | `cofi-ruta-backend/src/coffee-shops/*.spec.ts`, `test/db/coffee-shops.spec.ts` | Specs unitarios y de DB con la matriz de roles (SUPERADMIN, OWNER propio, OWNER ajeno, MANAGER, STAFF, USER). | `8bb7ead` |
| T4 | S7 | `cofi-rutas-frontend/src/services/coffee-shops.service.ts`, `src/types/coffee-shops.ts` | Cliente HTTP con `credentials: 'include'`, esquemas Zod y tipos. | `3f472ec` |
| T5 | S1, S4, S6, S7 | `app/admin/coffee-shops/page.tsx`, `src/components/dashboard/` | Listado con búsqueda, filtro por estado, paginación y alta; ítem CoffeeShops del sidebar a `/admin/coffee-shops`. | `3f472ec` |
| T6 | S2, S3, S5, S6, S7 | `app/admin/coffee-shops/[id]/page.tsx`, `src/components/dashboard/` | Ficha: datos base, horarios, menú y staff, con modal de confirmación para suspender. | `3f472ec` |
| T7 | S4, S5 | — | Matriz de roles por HTTP real y verificación de punta a punta. | ver L5 |

## Fuera de alcance

- Subida de imágenes (`coverUrl`, `imageUrl`): se aceptan como texto si el DTO ya los tiene, no hay
  upload ni storage en esta tarea.
- `SpecialHours`, `CoffeeShopTag` y el matcher.
- Crear usuarios o membresías nuevas desde cero: el staff se agrega por email de un usuario
  existente, con la API de `merchants`.
- Los demás ítems del sidebar del panel siguen apuntando a `/dashboard/*`.

## Log

### L1 (verbatim, 2026-12-19)

"Perfecto ahora haremos de cafeterias + staff en usuario.
sobre el home por el momento lo dejaremos asi porque lo importante es la parte administrativa.
sobre el codigo muerto eliminalo.
fontdisplay esto como se resuelve?
y sobre el compose.yml si queiro que sea permanente porque me consumiran mucha ram."

### L2 (verbatim, respuestas del dueño)

"1. de hecho es base + horarios y menu ya que hicimos un scraping de cafeterias para sacar los datos de prueba"
"2. Dentro de la ficha de la cafetería (recomendado)"
"3. SUPERADMIN todo + OWNER su cafetería (recomendado)"
"4. Suspender con cambio de estado (recomendado)"

### L3 (evidencia del árbol, 2026-12-19)

- `CoffeeShop`: `name, slug (unique), description?, address, neighborhood?, latitude/longitude
  (Decimal 9,6 obligatorias), phone?, whatsapp?, instagram?, coverUrl?, status
  (DRAFT|ACTIVE|SUSPENDED)`, contadores de rating.
- `OpeningHours`: `dayOfWeek Int`, `openTime`/`closeTime` `DateTime @db.Time(0)`,
  `@@unique([coffeeShopId, dayOfWeek, openTime])`. `cafes.json` usa `dayOfWeek` 1..6.
- `MenuItem`: `categoryId` obligatorio (`Category` global con `name`/`slug` únicos), `price`
  Decimal(10,2), `isAvailable`, `isFeatured`, `sortOrder`, `archivedAt?`,
  `@@unique([coffeeShopId, name])`.
- `merchants` ya expone `GET/POST/PATCH/DELETE /api/v1/merchants/:coffeeShopId/staff` con
  `@UseGuards(JwtAuthGuard, MerchantGuard)` y `@MerchantRoles(OWNER)`; `SUPERADMIN` pasa sin
  pertenencia.
- No existe ningún endpoint de administración de cafeterías: `cafes` es lectura pública.
- El sidebar del panel es `src/components/dashboard/SuperadminSidebar.tsx`; sus `NAV_ITEMS`
  apuntan a `/dashboard/*` salvo `Users`, que ya se reapuntó a `/admin/users`.

### L4 (evidencia de ejecución, 2026-12-20)

- Backend: `pnpm test:unit` de `src/coffee-shops` 84/84; `test:db` de `test/db/coffee-shops.spec.ts`
  17/17 (con `DATABASE_URL_TEST` derivado: el `.env.test` del contenedor apunta a
  `localhost:5432/cofi_rutas_v2_test`, que desde el contenedor no existe); `pnpm lint` 0 errores.
- Frontend: `pnpm test` 96/96 en 16 archivos, `tsc --noEmit` limpio, `pnpm lint` 0 errores (30
  warnings preexistentes).
- **Trampa del dev server**: el `nest --watch` del contenedor no recargó el módulo nuevo; las rutas
  dieron 404 hasta reiniciar `cofi_backend`. Si un endpoint recién creado devuelve 404, reiniciar el
  contenedor antes de dudar del código.
- Matriz por HTTP real (`TEST_USER_PASSWORD` del dueño): `GET /admin/coffee-shops` 200 para
  SUPERADMIN (22 cafeterías) y 200 para OWNER (1, la suya); 403 para MANAGER, STAFF y USER.
  `GET /admin/categories` 200 para SUPERADMIN y OWNER.
- Scoping y reglas, en vivo: OWNER sobre su cafetería 200; OWNER sobre una ajena
  `403 COFFEE_SHOP_FORBIDDEN`; OWNER mandando `status` `403 STATUS_REQUIRES_SUPERADMIN`; OWNER
  creando `403`.
- Mutaciones sobre una cafetería temporal del SUPERADMIN (borrada después de la base): alta 201;
  `PUT` de horarios con lunes y sábado devuelve el set; `dayOfWeek: 9` → `400` con
  `field: hours.0.dayOfWeek`; ítem de menú 201, duplicado `409 MENU_ITEM_NAME_TAKEN`, `PATCH` de
  precio/`isFeatured`, `DELETE` deja `archivedAt` y desaparece del menú del detalle; `status`
  SUSPENDED; slug repetido `409 COFFEE_SHOP_SLUG_TAKEN`.
- Frontend: `/admin/coffee-shops` y `/admin/coffee-shops/:id` 200 con la cookie del superadmin;
  307 a `/login` sin cookie.
- Limpieza: la cafetería temporal se borró con SQL (no hay `DELETE` por contrato); el listado volvió
  a 22.
