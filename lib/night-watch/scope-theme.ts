/**
 * Fixed colours for the live sensor plots: violet wireframe on a black instrument
 * card. The card is always dark, so these don't follow the light/dark theme.
 */
export const SCOPE = {
  trace: '#a78bfa',
  bright: '#ddd6fe',
  away: '#60a5fa',
  toward: '#f472b6',
  noise: '#94a3b8',
  bg: '#07060b',
  text: 'rgba(221, 214, 254, 0.6)',
  grid: 'rgba(167, 139, 250, 0.09)',
  gridStrong: 'rgba(167, 139, 250, 0.3)',
  font: '10px ui-sans-serif, system-ui, sans-serif',
} as const;

/** `#rrggbb` → `rgba(r, g, b, a)`. */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
