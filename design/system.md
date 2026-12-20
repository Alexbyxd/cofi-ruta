# CofiRutas — design system

Synced from `cofi-rutas-frontend/app/globals.css` (Tailwind v4 `@theme` + `:root`) and
`DESIGN.md` (palette, elevation, components). Every value below is found in those files.

## Colors

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--color-espresso-ink` | `#1A0F0A` | ink: text, 3px borders, hard shadows | globals.css @theme |
| `--color-cream-bg` | `#FAF4EC` | app canvas | globals.css @theme · DESIGN.md L148 |
| `--color-crema-gold` | `#E59840` | primary actions, table header, active filter | globals.css @theme · DESIGN.md L150 |
| `--color-gold-light` | `#FFB86D` | hover of the primary action | globals.css @theme · DESIGN.md L37 |
| `--color-yellow-action` | `#FACC15` | highlight badge / inline action | globals.css @theme |
| `--color-deep-mocha` | `#4A2E1B` | eyebrows, secondary titles | globals.css @theme · DESIGN.md L151 |
| `--color-terracotta` | `#DE7C5A` | accent, destructive confirm, CofiDúo | globals.css @theme · DESIGN.md L152 |
| `--color-terracotta-light` | `#FFDBCF` | terracotta chip background | globals.css @theme |
| `--color-leaf-green` | `#6B8E4E` | active / verified state | globals.css @theme · DESIGN.md L153 |
| `--color-badge-matcha` | `#6B8E4E` | alias of leaf green | globals.css @theme |
| `--color-surface` | `#FFF8F0` | row hover, soft panels | globals.css @theme |
| `--color-surface-card` | `#FFFFFF` | cards, modals, tables | globals.css @theme |
| `--color-surface-container` | `#F3EDE5` | inactive chips, skeletons | globals.css @theme |
| `--color-surface-container-high` | `#EDE7DF` | secondary fills | globals.css @theme |
| `--color-frappe-toffee` | `#D8B18A` | neutral accent, chips | globals.css @theme · DESIGN.md L154 |
| `--color-secondary-container` | `#FFD1B5` | secondary container | globals.css @theme |
| `--color-tertiary` | `#984628` | tertiary accents | globals.css @theme |
| `--color-tertiary-container` | `#F48E6A` | tertiary container | globals.css @theme |
| `--color-on-surface-variant` | `#524437` | metadata text | globals.css @theme |
| `--color-on-secondary-container` | `#7A5842` | text on secondary | globals.css @theme |
| `--color-primary-container` | `#E59840` | alias of crema gold | globals.css @theme |
| `--color-error` | `#BA1A1A` | invalid border, error text | globals.css @theme |
| `--color-error-container` | `#FFDAD6` | error banner background | globals.css @theme |
| `--color-on-error-container` | `#93000A` | text on error container | globals.css @theme |
| `--color-on-error` | `#FFFFFF` | text on error | globals.css @theme |
| `--color-on-primary` | `#FFFFFF` | text on primary | globals.css @theme |
| `--canvas` | `#FAF4EC` | `body` background | globals.css :root |
| `--ink` | `#1A0F0A` | `body` color | globals.css :root |
| `--card` | `#FFFFFF` | card fill | globals.css :root |
| `--crema-gold` | `#E59840` | legacy alias | globals.css :root |
| `--deep-mocha` | `#4A2E1B` | legacy alias | globals.css :root |
| `--terracotta` | `#DE7C5A` | legacy alias | globals.css :root |
| `--leaf-green` | `#6B8E4E` | legacy alias | globals.css :root |

## Typography

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--font-display` | `var(--font-space-grotesk), "Space Grotesk", sans-serif` | headlines, badges, buttons, labels (uppercase) | globals.css @theme · DESIGN.md L158 |
| `--font-body` | `var(--font-dm-sans), "DM Sans", sans-serif` | body copy, table cells, metadata | globals.css @theme · DESIGN.md L159 |

Scale in use: 11px uppercase labels (`letter-spacing 0.06em`), 12px chips and buttons, 14px
table cells, 16px body, 20–32px headings at weight 900. Uppercase rule: tags, chips and CTAs.

## Spacing

8px grid; gaps between interactive cards match the shadow offset (DESIGN.md L164-170).
Panel containers keep a 16px outer padding on mobile and 24–32px on desktop.

## Radius

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--radius-lg` | `8px` | buttons, inputs, cards, modals | DESIGN.md L185 · `.brutal-btn-primary` border-radius |
| `--radius-sm` | `4px` | checkbox inner rounding | DESIGN.md L208 |
| pill | `9999px` | micro tags and status chips only | DESIGN.md L186 |

## Shadows

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `shadow-brutal-sm` | `2px 2px 0px 0px #1A0F0A` | chips, inputs, icon buttons | globals.css `.brutal-shadow-sm` L70 |
| `shadow-brutal` | `4px 4px 0px 0px #1A0F0A` | cards, buttons, tables | globals.css `.brutal-shadow` L66 |
| `shadow-brutal-lg` | `8px 8px 0px 0px #1A0F0A` | modals, sticky navigation | globals.css `.brutal-shadow-lg` L74 |

No blurred shadows anywhere (DESIGN.md L172-181).

## Motion

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--motion-press` | `transform 0.1s ease, box-shadow 0.1s ease` | buttons, cards, icon buttons | globals.css L87 and L105 |
| `--motion-pressed` | `translate(4px, 4px)` with `0px 0px 0px 0px` shadow | `:active` state | DESIGN.md L181 |

`prefers-reduced-motion: reduce` removes the press translation and any transition.

## Component rules

| Component | Rule | Source |
| --- | --- | --- |
| Border | every actionable card, modal, tag and input: `3px solid #1A0F0A` | DESIGN.md L176 · `.brutal-border` |
| Primary button | `#E59840` fill, ink text, 3px border, 4px shadow, uppercase bold | DESIGN.md L193 |
| Secondary button | `#FFFFFF` fill, ink text, same border and shadow | DESIGN.md L194 |
| Accent / destructive | `#DE7C5A` fill, white text, same border and shadow | DESIGN.md L195 |
| Input | white fill, ink text, placeholder ink at 50%, 3px border, 2px shadow; focus shadow `#E59840` | DESIGN.md L205 · `.brutal-input` |
| Chip | inactive white with 2px border and 2px shadow; active `#E59840` fill | DESIGN.md L200 |
| Data table | white card, `#E59840` header row with 3px bottom rule, 2px ink hairline rows, `#FFF8F0` hover | DESIGN.md "Admin Data Tables" |
| Modal | white card, 3px border, level-3 shadow, 520px max width, ink scrim at 40%, no blur | DESIGN.md "Modals & Forms" |
| Destructive confirm | own modal, `AlertTriangle` in terracotta, consequence written, Accent confirm button | DESIGN.md "Destructive Confirmation" |
| Pagination | 32px prev/next buttons, count `1–20 de 143` in display type | DESIGN.md "Search, Filters & Pagination" |
