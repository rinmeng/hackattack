// Display helpers shared by dashboard components. Safe on client and server.

import { format } from 'date-fns';

import type { NwDeviceLive, NwTier } from '@/lib/types';

/** Series colors, from the theme's chart palette (chart-1 is too faint in light mode). */
export const SERIES_COLORS = [
  'var(--chart-2)',
  'var(--chart-4)',
  'var(--primary)',
  'var(--chart-3)',
  'var(--chart-5)',
  'var(--destructive)',
];

export function seriesColor(index: number): string {
  return SERIES_COLORS[index % SERIES_COLORS.length];
}

export function deviceNames(devices: readonly NwDeviceLive[]): Map<string, string> {
  return new Map(
    devices.map((d) => [d.device.id, `${d.device.room} (${d.device.name})`])
  );
}

export function fmtTime(iso: string | number): string {
  return format(new Date(iso), 'EEE HH:mm:ss');
}

export function fmtAgo(iso: string | null, now: number): string {
  if (!iso) return 'never';
  const t = Date.parse(iso);
  // Relative to `now` (server time from the stream), never the browser clock, so the
  // server render and the first client render agree.
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 5) return 'just now';
  if (s < 60) return `${s} s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86_400)} d ago`;
}

export function fmtDuration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h} h ${m} min` : `${m} min ${s % 60} s`;
}

export const TIER_LABEL: Record<NwTier, string> = {
  log: 'Logged',
  notify: 'Notify',
  escalate: 'Escalate',
};

export function tierVariant(tier: string): 'outline' | 'secondary' | 'destructive' {
  if (tier === 'escalate') return 'destructive';
  if (tier === 'notify') return 'secondary';
  return 'outline';
}
