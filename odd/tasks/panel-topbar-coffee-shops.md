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

### Contrato de API

| Método | Ruta | Respuesta |
|---|---|---|
| GET | `/api/v1/admin/coffee-shops` | `200 { data, total, page, limit, counts: { total, active, draft, suspended } }` |

`counts` es aditivo: todas las claves existentes mantienen su valor y tipo.

## Tasks

| ID | Specs | Ruta | Alcance | Commit |
|----|-------|------|---------|--------|
| T1 | S4 | `cofi-ruta-backend/src/coffee-shops/`, `test/db/` | `counts` en el listado, respetando el scoping de OWNER, con tests. | _pendiente_ |
| T2 | S1, S5 | `cofi-rutas-frontend/src/components/admin/layout/`, `app/admin/**` | `AdminTopBar` con pills (activa por pathname) y retiro del riel lateral en las 4 pantallas. | _pendiente_ |
| T3 | S2, S4, S5 | `components/admin/coffee-shops/`, `src/types/`, `src/services/` | Cabecera, stat cards con desglose, controles con iconos, tabla con iconos y paginación. | _pendiente_ |
| T4 | S3 | `components/admin/coffee-shops/` | Modal de ficha con acciones Editar y Suspender. | _pendiente_ |
| T5 | S1-S4 | — | Tests, `tsc`, lint, smoke HTTP por rol y captura del resultado. | _pendiente_ |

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
