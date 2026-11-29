/**
 * Colours for the live sensor plots, read from the page theme when drawing (never
 * during render). The violet accents are `--scope-*` in `app/globals.css` (hex, so
 * `withAlpha` can fade them); text, grid and background come
 * from the theme tokens, so the plots are light in light mode and dark in dark mode.
 */
export interface ScopeColors {
  trace: string;
  strong: string;
  away: string;
  toward: string;
  bg: string;
  text: string;
  grid: string;
  font: string;
}

export function scopePalette(el: HTMLElement): ScopeColors {
  const css = getComputedStyle(el);
  const v = (name: string, fallback: string) =>
    css.getPropertyValue(name).trim() || fallback;
  return {
    trace: v('--scope-trace', '#8b5cf6'),
    strong: v('--scope-strong', '#6d28d9'),
    away: v('--scope-away', '#3b82f6'),
    toward: v('--scope-toward', '#ec4899'),
    bg: v('--card', '#fff'),
    text: v('--muted-foreground', '#888'),
    grid: v('--border', '#ddd'),
    font: `10px ${css.fontFamily || 'ui-sans-serif, system-ui, sans-serif'}`,
  };
}

/** `#rrggbb` → `rgba(r, g, b, a)`. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
