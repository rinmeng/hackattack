// 100 ms frames → 1 s rows. Pure.

import type { NwFrame } from '@/lib/types';

import { mean } from './stats';

export interface SecondAggregate {
  /** Epoch ms of the second start. */
  t: number;
  rms_mean: number;
  rms_peak: number;
  band_low: number;
  band_mid: number;
  band_high: number;
  flux: number;
  motion: number;
  /** The second's velocity with the largest magnitude (sign kept). */
  velocity: number;
  /** Sonar checks dropped as noise during the second. */
  noise: number;
}

/** Mean and peak RMS, mean bands, max flux, max motion per whole second. */
export function aggregateFrames(frames: readonly NwFrame[]): SecondAggregate[] {
  const bySecond = new Map<number, NwFrame[]>();
  for (const f of frames) {
    const s = Math.floor(f.t / 1000) * 1000;
    const list = bySecond.get(s);
    if (list) list.push(f);
    else bySecond.set(s, [f]);
  }
  return [...bySecond.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([t, list]) => ({
      t,
      rms_mean: mean(list.map((f) => f.rms)),
      rms_peak: Math.max(...list.map((f) => f.rms)),
      band_low: mean(list.map((f) => f.low)),
      band_mid: mean(list.map((f) => f.mid)),
      band_high: mean(list.map((f) => f.high)),
      flux: Math.max(...list.map((f) => f.flux)),
      motion: Math.max(...list.map((f) => f.motion)),
      noise: list.reduce((n, f) => n + (f.noise ?? 0), 0),
      velocity: list.reduce(
        (best, f) =>
          Math.abs(f.velocity ?? 0) > Math.abs(best) ? (f.velocity ?? 0) : best,
        0
      ),
    }));
}
