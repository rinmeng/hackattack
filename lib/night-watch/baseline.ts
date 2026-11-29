// The background-noise model: per-feature median and MAD from a sensor's first
// seconds, and scoring against it. Pure.

import type { NwDeviceStat, NwFeature, NwStat } from '@/lib/types';

import { MAD_FLOOR, PASSIVE_FEATURES } from './constants';
import { robustZ } from './stats';

export interface NoiseModel {
  stats: Map<NwFeature, NwStat>;
}

export function buildNoiseModel(stats: readonly NwDeviceStat[]): NoiseModel {
  return { stats: new Map(stats.map((s) => [s.feature, s])) };
}

export interface ReadingFeatures {
  rms_peak: number;
  band_mid: number;
  flux: number;
  motion: number;
}

export interface Scores {
  zPassive: number;
  zMotion: number;
}

/** Passive z = max z of rms_peak, band_mid and flux. Motion z from motion. */
export function scoreReading(model: NoiseModel | null, r: ReadingFeatures): Scores {
  if (!model) return { zPassive: 0, zMotion: 0 };
  let zPassive = -Infinity;
  for (const f of PASSIVE_FEATURES) {
    const stat = model.stats.get(f);
    if (stat) zPassive = Math.max(zPassive, robustZ(r[f], stat, MAD_FLOOR[f]));
  }
  const motionStat = model.stats.get('motion');
  const zMotion = motionStat ? robustZ(r.motion, motionStat, MAD_FLOOR.motion) : 0;
  return {
    zPassive: Number.isFinite(zPassive) ? zPassive : 0,
    zMotion: Math.max(0, zMotion),
  };
}
