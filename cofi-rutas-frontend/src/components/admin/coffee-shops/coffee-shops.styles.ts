/**
 * Utilidades del sistema Coffee-Brutalism que las pantallas del módulo de
 * cafeterías necesitan además de las globales de `globals.css`: `shadow-brutal*`
 * y `brutal-border-2` sólo existían inyectadas por `AdminUsersScreen`, así que
 * se repiten acá (misma definición) para no depender del montaje de otra screen.
 */
export const COFFEE_SHOPS_STYLES = `
  .brutal-border-2 { border: 2px solid #1A0F0A; }
  .brutal-btn { transition: all 0.15s ease-out; }
  .brutal-btn:hover { transform: translate(-2px, -2px); box-shadow: 6px 6px 0px 0px #1A0F0A; }
  .brutal-btn:active { transform: translate(2px, 2px); box-shadow: 0px 0px 0px 0px #1A0F0A !important; }
  .brutal-card { transition: transform 0.15s ease, box-shadow 0.15s ease; }
  .brutal-card:hover { transform: translate(-2px, -2px); box-shadow: 6px 6px 0px 0px #1A0F0A; }
  .shadow-brutal-sm { box-shadow: 2px 2px 0px 0px #1A0F0A; }
  .shadow-brutal { box-shadow: 4px 4px 0px 0px #1A0F0A; }
  .shadow-brutal-lg { box-shadow: 8px 8px 0px 0px #1A0F0A; }
  .font-display { font-family: var(--font-space-grotesk), "Space Grotesk", sans-serif; }
  .font-body { font-family: var(--font-dm-sans), "DM Sans", sans-serif; }
`;
