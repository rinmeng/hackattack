// Small robust-statistics helpers. Pure, no I/O.

import type { NwStat } from '@/lib/types';

import { MAD_SCALE } from './constants';

export function quantile(values: readonly number[], q: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const pos = (sorted.length - 1) * Math.min(1, Math.max(0, q));
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function median(values: readonly number[]): number {
  return quantile(values, 0.5);
}

/** Median and median absolute deviation. */
export function robustStat(values: readonly number[]): NwStat {
  const m = median(values);
  const mad = median(values.map((x) => Math.abs(x - m)));
  return { median: m, mad, n: values.length };
}

export function mean(values: readonly number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((s, x) => s + x, 0) / values.length;
}

export function stdDev(values: readonly number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(values.reduce((s, x) => s + (x - m) ** 2, 0) / (values.length - 1));
}

export function clip(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

/** z = (x - median) / (1.4826 * MAD), with MAD floored. */
export function robustZ(x: number, stat: NwStat, madFloor: number): number {
  return (x - stat.median) / (MAD_SCALE * Math.max(stat.mad, madFloor));
}

export function round(x: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(x * f) / f;
}
