# ODD: panel-topbar-coffee-shops

Implementación del artboard `design/analytics-overview/02-cafeterias.html`: barra superior con pills
en todo el panel y la pantalla de cafeterías con stats, tabla con iconos y ficha en modal.
Branch: `feat/panel-topbar-coffee-shops` (desde `develop`). Runners: `pnpm test:unit` y `pnpm test:db`
(backend, dentro de `cofi_backend`), `pnpm test` (frontend, dentro de `cofi_frontend`).

## Specs

S1: Handoff del artboard `design/analytics-overview/02-cafeterias.html`. Decisión del dueño ante la
pregunta de alcance: "Sí: barra superior en todo el panel + pantalla de cafeterías". La barra
superior con pills (marca + pills de secciones + acciones de cuenta) **reemplaza al riel lateral**
en las pantallas del panel: `/admin`, `/admin/users`, `/admin/coffee-shops` y
`/admin/coffee-shops/[id]`.

S2: La pantalla `/admin/coffee-shops` sigue la construcción del artboard:
- Cabecera de página: eyebrow `Operación · N registros`, título `CAFETERÍAS` en display mayúscula
  con icono, y acción primaria `+ Nueva cafetería` (abre el modal de alta existente).
- Cuatro stat cards con tile de icono por tono, valor, etiqueta, desglose con iconos y barra
  segmentada: Cafeterías (total, desglose activas/borrador/suspendidas), Activas (porcentaje),
  Membresías de staff y, si la API lo permite, Ítems de menú.
- Barra de controles: buscador y chips de filtro (Todas / Activas / Borrador / Suspendidas) con
  icono.
- Tabla con iconos en las cabeceras, tile de icono por fila, nombre + slug como línea secundaria,
  pin de barrio, chip de estado con icono, contadores de staff y menú con icono, y botones de
  acción por fila.
- Paginación con flechas y contador.

S3: Al tocar una fila se abre un **modal de ficha** con toda la información de la cafetería
(slug, estado, barrio, dirección, teléfono, staff, coordenadas, ítems de menú) y las acciones
Cerrar / Editar (abre el formulario de edición existente) / Suspender (solo visible para
SUPERADMIN; abre la confirmación existente de suspensión). `role="dialog"`, `aria-modal`, cierre
con Escape y con el scrim.

S4: Las stat cards muestran datos reales. `GET /api/v1/admin/coffee-shops` suma
`counts: { total, active, draft, suspended }` calculado sobre el conjunto que el actor puede ver
(SUPERADMIN: todas; OWNER: solo las suyas) y **no** afectado por los filtros de la consulta. La
forma `{ data, total, page, limit }` no cambia.

S5: colores, tipografía, espaciado, radios y sombras salen de `design/system.md`
(`cofi-rutas-frontend/app/globals.css` + `DESIGN.md`). No se copia el HTML del artboard: se usan
los componentes, clases y tokens del proyecto (`brutal-border`, `shadow-brutal*`, `bg-cream-bg`,
`bg-crema-gold`, `text-espresso-ink`, `font-display`, iconos `lucide-react`).

S6: fuera del artboard 02 no se rediseña el contenido de las otras pantallas: `/admin/users` y
`/admin` conservan sus tablas y tarjetas, solo cambian el shell (pierden el riel lateral y ganan la
barra superior). No se agrega búsqueda global ni campana a la barra si no tienen comportamiento
real. Los modales de alta/edición y de suspensión ya existentes se mantienen.

S7: "quiero que cubra todo el ancho posible". Las pantallas del panel pierden sus topes de ancho
(`max-w-[1400px]`, `max-w-[1600px]`, `max-w-[1200px]`) y el `mx-auto`: la barra superior, las stat
cards y las tablas ocupan todo el viewport, conservando solo el padding horizontal.

S8: "Sobre los stats quiero que este todo completo puedes agregar endpoints". `counts` gana `staff`
(filas de `MerchantStaff` de las cafeterías visibles) y `menuItems` (filas de `MenuItem` no
archivadas), en la misma transacción y con el mismo scoping; `CoffeeShopStats` renderiza las cuatro
cards: Cafeterías, Activas, Membresías de staff e Ítems de menú.

S9: "en nueva cafeteria no muestra toda la informacion que deberia guardar" — decisión del dueño:
"Estado + portada + horarios y menú en el alta (wizard)". El alta de una cafetería pasa a un
wizard de tres pasos:
1. Datos base: los campos actuales más `status` (Borrador / Activa / Suspendida, solo
   SUPERADMIN) y `coverUrl` (portada).
2. Horarios: los 7 días (1 = lunes .. 7 = domingo) con `open`/`close` `HH:MM`; se puede saltear.
3. Menú: ítems a agregar (categoría, nombre, precio, descripción), con alta y quita en la lista;
   se puede saltear.
Al confirmar, el wizard crea la cafetería (`POST`), guarda los horarios (`PUT .../opening-hours`) y
crea cada ítem (`POST .../menu`). Si el `POST` inicial funciona y falla un paso posterior, recuerda
el id creado y reintenta solo lo que falta, sin volver a crear la cafetería.

S10: `coverUrl` existe en `CoffeeShop` pero el DTO del backend no lo acepta: se suma como texto
opcional (`max 500`) a los esquemas de alta y edición y se devuelve en la fila y el detalle.

### Contrato de API

| Método | Ruta | Respuesta |
|---|---|---|
| GET | `/api/v1/admin/coffee-shops` | `200 { data, total, page, limit, counts: { total, active, draft, suspended } }` |

`counts` es aditivo: todas las claves existentes mantienen su valor y tipo.

## Tasks

| ID | Specs | Ruta | Alcance | Commit |
|----|-------|------|---------|--------|
| T1 | S4 | `cofi-ruta-backend/src/coffee-shops/`, `test/db/` | `counts` en el listado, respetando el scoping de OWNER, con tests. | `3fa37a8` |
| T2 | S1, S5 | `cofi-rutas-frontend/src/components/admin/layout/`, `app/admin/**` | `AdminTopBar` con pills (activa por pathname) y retiro del riel lateral en las 4 pantallas. | `ec1c6c3` |
| T3 | S2, S4, S5 | `components/admin/coffee-shops/`, `src/types/`, `src/services/` | Cabecera, stat cards con desglose, controles con iconos, tabla con iconos y paginación. | `ec1c6c3` |
| T4 | S3 | `components/admin/coffee-shops/` | Modal de ficha con acciones Editar y Suspender. | `ec1c6c3` |
| T5 | S1-S4 | — | Tests, `tsc`, lint, smoke HTTP por rol y captura del resultado. | ver L3 |

## Log

### L1 (verbatim, 2026-12-20)

Handoff del artboard `design/analytics-overview/02-cafeterias.html` ("Cafeterías: top bar con pills,
stats con desglose, tabla con iconos y ficha en modal"). Respuesta del dueño a la pregunta de
alcance: "Sí: barra superior en todo el panel + pantalla de cafeterías".

### L2 (contexto, 2026-12-20)

- El panel hoy usa `SuperadminSidebar` (riel lateral) + `SuperadminHeader` en `/admin`,
  `/admin/users`, `/admin/coffee-shops` y `/admin/coffee-shops/[id]`.
- `GET /api/v1/admin/coffee-shops` devuelve `{ data, total, page, limit }` sin conteos por estado.
- Existentes que se reutilizan: `CoffeeShopFormModal` (alta/edición), `SuspendCoffeeShopModal`,
  `CoffeeShopsListTable`, `CoffeeShopSearchBox`, `CoffeeShopStatusFilterChips`,
  `CoffeeShopsPagination`, `coffee-shops.service.ts`, tipos Zod.

### L3 (evidencia de ejecución, 2026-12-20)

- Backend: `test:unit` de `src/coffee-shops` 86/86 y `test:db` de `coffee-shops.spec.ts` 19/19;
  `pnpm lint` 0 errores.
- Frontend: `pnpm test` 19 archivos / 115 tests, `tsc --noEmit` limpio, `pnpm lint` 0 errores (30
  warnings preexistentes).
- Smoke HTTP real: `GET /api/v1/admin/coffee-shops` con SUPERADMIN devuelve
  `counts: { total: 22, active: 22, draft: 0, suspended: 0 }`; con `?status=SUSPENDED` los counts no
  cambian (siguen 22/22/0/0) aunque `total` filtrado sea 0; el OWNER recibe `counts.total: 1` (solo
  su cafetería). `/admin/coffee-shops` responde 200 con la cookie del superadmin y 307 a `/login`
  sin cookie.
- Se borraron los tres componentes del riel que quedaron sin uso (`SuperadminSidebar`,
  `SuperadminHeader`, `AdminBottomNav`): los workers no pueden borrar archivos, lo hizo el padre.
- Las stat cards muestran Cafeterías y Activas (lo que `counts` alimenta). Membresías de staff e
  Ítems de menú no se renderizaron porque la API no expone esos totales; no se inventaron números ni
  endpoints. La celda Menú de la tabla muestra `—` cuando la fila no trae `menuCount`.
- `CoffeeShopFormModal` ganó modo edición; la ficha del modal pide `GET /admin/coffee-shops/:id` para
  teléfono y menú.
- El click en una fila abre la ficha en modal en lugar de navegar a `/admin/coffee-shops/[id]`; la
  ruta de detalle sigue funcionando con la barra superior.

### L4 (verbatim, 2026-12-20)

"quiero que cubra todo el ancho posible . Sobre los stats quiero que este todo completo puedes agregar endpoints"

### L5 (evidencia de L4, 2026-12-20)

- `counts` final: `{ total, active, draft, suspended, staff, menuItems }`, todo en la misma
  transacción y sobre el conjunto visible del actor; los archivados no cuentan en `menuItems`.
- En vivo con SUPERADMIN: `{ total: 22, active: 22, draft: 0, suspended: 0, staff: 4, menuItems: 154 }`;
  con `?status=SUSPENDED` los seis números no cambian (total filtrado 0). OWNER ve los suyos:
  `{ total: 1, active: 1, draft: 0, suspended: 0, staff: 4, menuItems: 7 }`.
- `GET /admin/coffee-shops` y `/admin/users` responden 200 con la cookie del superadmin.
- Backend: 86 unit + 19 DB verdes, lint 0 errores. Frontend: 116 tests en 19 archivos, `tsc` limpio,
  lint 0 errores. Sin `max-w` de pantalla en `components/admin` ni `app/admin`.

### L6 (verbatim, 2026-12-20)

"en nueva cafeteria no muestra toda la informacion que deberia guardar"

### L7 (decisión del dueño)

"Estado + portada + horarios y menú en el alta (wizard)"

### L8 (evidencia del árbol, 2026-12-20)

- `CoffeeShopFormModal` ya pide y envía `name, slug, description, address, neighborhood,
  latitude, longitude, phone, whatsapp, instagram`; no renderiza `status` ni `coverUrl`.
- El DTO del backend acepta `status` en alta y edición, pero no `coverUrl`.
- Horarios, menú y staff se editan hoy solo en la ficha (`/admin/coffee-shops/[id]`).

### L9 (evidencia del wizard, 2026-12-20)

- Backend (`60a4842`): `coverUrl` opcional (trim, máx. 500) en create/update, persistido y devuelto
  en fila y detalle; `null` lo limpia. 88 unit + 21 DB verdes, lint 0 errores.
- Frontend (`2bf31ea`): wizard de 3 pasos (Datos con estado solo-SUPERADMIN y portada → Horarios →
  Menú), orquestación con reintento por id creado en `coffee-shop-wizard-submission.ts`. 130 tests
  en 19 archivos, `tsc` limpio, lint 0 errores.
- Smoke HTTP real del flujo completo: `POST` con `status: ACTIVE` y `coverUrl` → 201 con ambos
  guardados; `PUT .../opening-hours` (lunes 08:00–20:00) devuelve el set; `POST .../menu` crea el
  ítem; el detalle trae `coverUrl`, 1 horario y el ítem del menú. Cafetería temporal borrada: el
  listado volvió a 22 y `counts` a `{22, 22, 0, 0, staff: 4, menuItems: 154}`.
