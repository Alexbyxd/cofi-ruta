# ODD: home-lucide-dev-users

Home del cliente en `/home` (el monolito que hoy vive en `/dashboard`), iconos `lucide-react` en
lugar de la fuente Material Symbols, y una identidad de prueba por rol para recorrer el flujo.
Branch: `feat/home-lucide-dev-users` (desde `develop`). Runner: `pnpm test` (frontend, dentro de
`cofi_frontend`), `pnpm test:unit` (backend).

## Specs

S1: "Todos los cambios que hicimos del tailwind mandalos a una nueva rama donde ademas haremos mas
cambios." Decisión del dueño: "Todo en la rama nueva, compose incluido". La rama
`feat/home-lucide-dev-users` nace de `develop` y lleva, en commits separados: los límites de
memoria de `compose.yml`, los tokens de Tailwind, la migración de `/home`, los iconos y los
usuarios de prueba.

S2: "La pagina que esta en dashboard deberia ir a una /home , en otras palabras copialo a esa nueva
ruta." Decisión del dueño ante la duda de flujo: gana el monolito de `/dashboard`. Por lo tanto:
`cofi-rutas-frontend/app/home/page.tsx` es el monolito; `/dashboard` y `/inicio` redirigen a
`/home`; `app/login/page.tsx` manda a `/home` tras el login exitoso; `/home` entra en
`protectedPaths` y en `matcher` de `proxy.ts`; el header de la pantalla linkea a `/home`, no a
`/inicio`; el desvío de `SUPERADMIN` a `/admin` se mantiene.

S3: "aplica los iconos de acuerdo a la libreria que tenemos instalada de iconos." Decisión del
dueño: "Dashboard + las dos del superadmin, y saco la fuente". Las apariciones de
`material-symbols-outlined` de la pantalla de cliente y de `SuperadminHeader` y
`SuperadminSidebar` pasan a componentes de `lucide-react` (`^1.66.0`, ya instalado); se quita el
`@import` de Material Symbols de `app/globals.css`.

S4: "Crea usuarios de prueba de todos los roles que tenemos en @cofi-ruta-backend/prisma/schema.prisma
, para que entre con cada uno de ellos para ver el flujo y proteccion de rutas de cada uno."
Decisión del dueño: "Una env var TEST_USER_PASSWORD para todos". Roles del schema: `Role.USER`,
`Role.SUPERADMIN` y `MerchantRole.OWNER | MANAGER | STAFF` (vía `MerchantStaff`), o sea cinco
identidades. Como el seed ya no admite credenciales fijas, el script lee `TEST_USER_PASSWORD` del
entorno y, si falta, no crea nada y lo informa.

## Tasks

| ID | Specs | Ruta | Alcance | Commit |
|----|-------|------|---------|--------|
| T1 | S1 | `compose.yml` | Commitear los límites de memoria ya aplicados y verificados (postgres 256m, backend 900m, frontend 1400m) en la rama nueva. | `7ecacd7` |
| T2 | S1 | `cofi-rutas-frontend/app/globals.css`, `app/dashboard/page.tsx` | Commitear los tokens Coffee-Brutalism en `@theme` y las familias de fuente por `var(--font-*)`. | `0500ce6` |
| T3 | S2 | `app/home/`, `app/dashboard/`, `app/inicio/`, `proxy.ts`, `app/login/page.tsx`, `next.config.ts` | `/home` es el monolito; `/dashboard` y `/inicio` redirigen; login a `/home`; `/home` protegida. | `e7ee384` |
| T4 | S3 | `app/home/page.tsx`, `src/components/dashboard/Superadmin*.tsx`, `app/globals.css` | Reemplazar los iconos de Material Symbols por `lucide-react` y sacar el `@import` de la fuente. | `ef02c26` |
| T5 | S4 | `cofi-ruta-backend/prisma/` | Script de usuarios de prueba por rol leyendo `TEST_USER_PASSWORD`. | `479f83b` |

## Fuera de alcance

- Cablear el monolito de `/home` a la API: hoy tiene los datos hardcodeados. S2 sólo mueve la ruta.
- Borrar `src/components/inicio/**` y `useInicioData`, que quedan sin consumidor al retirarse
  `/inicio`. Se dejan en su lugar y se reportan.
- `font-display` sin definir en `app/admin/page.tsx` (cae a DM Sans).

## Log

### L1 (verbatim, 2026-12-19)

"vale vamos a empezar primero todo en orden:
1. Todos los cambios que hicimos del tailwind mandalos a una nueva rama donde ademas haremos mas cambios.
2. La pagina que esta en dashboard deberia ir a una /home , en otras palabras copialo a esa nueva ruta.
3. aplica los iconos de acuerdo a la libreria que tenemos instalada de iconos.
4. Crea usuarios de prueba de todos los roles que tenemos en @cofi-ruta-backend/prisma/schema.prisma , para que entre con cada uno de ellos para ver el flujo y proteccion de rutas de cada uno.

Alguna pregunta ?"

### L2 (verbatim, respuestas del dueño)

"1. tengo una garnde duda y quiero tu opinion, en dashboard es el dashboard del cliente ? o del admin?. porque mira hay una ruta /inicio donde eso si es la pantalla que siempre debe aparecer al loguarse y demas. entonces como es el flujo me perdi ayudame"
"2. Una env var TEST_USER_PASSWORD para todos"
"3. Dashboard + las dos del superadmin, y saco la fuente"
"4. Todo en la rama nueva, compose incluido"

### L3 (decisión, verbatim de la opción elegida)

"Gana el monolito de /dashboard (mi recomendación)": /home = copia del monolito de /dashboard;
/dashboard y /inicio redirigen a /home; el login va a /home; /home se agrega a proxy.ts.

### L4 (evidencia del árbol, 2026-12-19)

- `Role = USER | SUPERADMIN`; `MerchantRole = OWNER | MANAGER | STAFF` (schema.prisma L13-22).
- `proxy.ts`: `protectedPaths` y `matcher` listan `/dashboard`, `/profile`, `/settings`,
  `/api/protected`; `/inicio` no está protegida.
- `app/login/page.tsx:47`: `onSuccess: () => router.replace('/dashboard')`.
- `app/dashboard/page.tsx` (848 líneas) no llama a la API; `app/inicio/page.tsx` sí, vía
  `useInicioData` → `cafesService`.
- `lucide-react ^1.66.0` ya en `dependencies` y usado por los componentes de auth.
- Iconos Material Symbols: 46 en `app/dashboard/page.tsx`, 5 en `SuperadminHeader.tsx`, 2 en
  `SuperadminSidebar.tsx`; `@import` de la fuente en la línea 1 de `app/globals.css`.

### L5 (verificación, 2026-12-19)

- Redirects: `/home` 307 a `/login?redirect=%2Fhome`, `/dashboard` 307 a `/home`, `/inicio` 307 a
  `/home`, `/admin` 200.
- Matriz de roles con sesión real (`POST /api/v1/auth/sign-in/email` y luego `GET /home` y
  `GET /api/v1/panel-access`): `test-user` /home 200 y panel-access 403; `test-superadmin` 200 y
  `SUPERADMIN`; `test-owner` 200 y `OWNER`; `test-manager` 200 y panel-access 403;
  `test-staff` 200 y 403. Sin cookie, `/home` responde 307.
- `pnpm lint` del frontend: 0 errores, 54 warnings preexistentes. `pnpm test`: 23/23.
- `tsc --noEmit` en `cofi_frontend`: sin salida, exit 0.
- Los usuarios quedaron en la base con la contraseña efímera que usó el worker para verificar;
  reejecutar `pnpm db:seed:dev-users` con el `TEST_USER_PASSWORD` propio la reescribe, porque el
  script hace upsert de `Account.password`.
