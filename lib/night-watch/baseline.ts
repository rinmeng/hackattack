// Baselines: per device, feature and hour of week, using median and MAD. Pure.

import type {
  NwBaselineRow,
  NwDeviceStat,
  NwDriftItem,
  NwFeature,
  NwSlotStat,
  NwStat,
} from '@/lib/types';

import {
  DEAD_SLOT_MARGIN_DB,
  DEAD_SLOT_QUANTILE,
  DRIFT_MARGIN_MADS,
  FEATURES,
  INCREMENTAL_ALPHA,
  INCREMENTAL_DELTA,
  MAD_FLOOR,
  MAD_SCALE,
  MIN_SLOT_SAMPLES,
  PASSIVE_FEATURES,
} from './constants';
import { clip, median, quantile, robustZ } from './stats';

export function isFeature(value: string): value is NwFeature {
  return FEATURES.some((f) => f === value);
}

const slotKey = (feature: NwFeature, how: number) => `${feature}:${how}`;

/**
 * Everything needed to score one device's readings.
 * - `cold`: fewer than COLD_START_NIGHTS nights, so only device-wide stats are used and
 *   no slot is known to be dead.
 */
export interface BaselineModel {
  cold: boolean;
  slots: Map<string, NwStat>;
  hourPooled: Map<string, NwStat>;
  deviceWide: Map<NwFeature, NwStat>;
  dead: Set<number>;
}

function pool(stats: NwStat[]): NwStat | null {
  if (stats.length === 0) return null;
  return {
    median: median(stats.map((s) => s.median)),
    mad: median(stats.map((s) => s.mad)),
    n: stats.reduce((s, x) => s + x.n, 0),
  };
}

/** Builds a full model from stored per-slot baseline rows. */
export function buildModel(rows: readonly NwBaselineRow[]): BaselineModel {
  const slots = new Map<string, NwStat>();
  const byHour = new Map<string, NwStat[]>();
  const byFeature = new Map<NwFeature, NwStat[]>();

  for (const row of rows) {
    if (!isFeature(row.feature)) continue;
    const stat: NwStat = { median: row.median, mad: row.mad, n: row.n };
    slots.set(slotKey(row.feature, row.hour_of_week), stat);
    if (row.n < MIN_SLOT_SAMPLES) continue;
    const hk = slotKey(row.feature, row.hour_of_week % 24);
    byHour.set(hk, [...(byHour.get(hk) ?? []), stat]);
    byFeature.set(row.feature, [...(byFeature.get(row.feature) ?? []), stat]);
  }

  const hourPooled = new Map<string, NwStat>();
  for (const [k, list] of byHour) {
    const p = pool(list);
    if (p) hourPooled.set(k, p);
  }
  const deviceWide = new Map<NwFeature, NwStat>();
  for (const [f, list] of byFeature) {
    const p = pool(list);
    if (p) deviceWide.set(f, p);
  }

  const model: BaselineModel = {
    cold: false,
    slots,
    hourPooled,
    deviceWide,
    dead: new Set(),
  };
  model.dead = computeDeadSlots(model);
  return model;
}

/** Cold-start model: device-wide quantiles only. */
export function buildColdModel(stats: readonly NwDeviceStat[]): BaselineModel {
  const deviceWide = new Map<NwFeature, NwStat>();
  for (const s of stats)
    deviceWide.set(s.feature, { median: s.median, mad: s.mad, n: s.n });
  return {
    cold: true,
    slots: new Map(),
    hourPooled: new Map(),
    deviceWide,
    dead: new Set(),
  };
}

/** Slot stat, falling back to the same hour on other days, then device-wide. */
export function lookup(
  model: BaselineModel,
  feature: NwFeature,
  how: number
): NwStat | null {
  const slot = model.slots.get(slotKey(feature, how));
  if (slot && slot.n >= MIN_SLOT_SAMPLES) return slot;
  return (
    model.hourPooled.get(slotKey(feature, how % 24)) ??
    model.deviceWide.get(feature) ??
    null
  );
}

/**
 * A slot is dead when its median activity (rms_peak) is at or below the device's 25th
 * percentile across all 168 slots, plus a small tolerance.
 */
export function computeDeadSlots(model: BaselineModel): Set<number> {
  const medians: { how: number; m: number }[] = [];
  for (let how = 0; how < 168; how++) {
    const s = lookup(model, 'rms_peak', how);
    if (s) medians.push({ how, m: s.median });
  }
  if (medians.length === 0) return new Set();
  const p25 = quantile(
    medians.map((x) => x.m),
    DEAD_SLOT_QUANTILE
  );
  return new Set(
    medians.filter((x) => x.m <= p25 + DEAD_SLOT_MARGIN_DB).map((x) => x.how)
  );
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
export function scoreReading(
  model: BaselineModel | null,
  r: ReadingFeatures,
  how: number
): Scores {
  if (!model) return { zPassive: 0, zMotion: 0 };
  let zPassive = -Infinity;
  for (const f of PASSIVE_FEATURES) {
    const stat = lookup(model, f, how);
    if (stat) zPassive = Math.max(zPassive, robustZ(r[f], stat, MAD_FLOOR[f]));
  }
  const motionStat = lookup(model, 'motion', how);
  const zMotion = motionStat ? robustZ(r.motion, motionStat, MAD_FLOOR.motion) : 0;
  return {
    zPassive: Number.isFinite(zPassive) ? zPassive : 0,
    zMotion: Math.max(0, zMotion),
  };
}

/**
 * Clipped incremental update: m_new = m + clip(alpha * (x - m), -delta, delta), and the
 * same for MAD against |x - m|. One odd sample can only nudge a baseline.
 */
export function incrementalUpdate(stat: NwStat, x: number, feature: NwFeature): NwStat {
  const d = INCREMENTAL_DELTA[feature];
  const m = stat.median + clip(INCREMENTAL_ALPHA * (x - stat.median), -d, d);
  const mad = Math.max(
    0,
    stat.mad + clip(INCREMENTAL_ALPHA * (Math.abs(x - stat.median) - stat.mad), -d, d)
  );
  return { median: m, mad, n: stat.n + 1 };
}

function scaled(stat: { mad: number }, feature: NwFeature): number {
  return MAD_SCALE * Math.max(stat.mad, MAD_FLOOR[feature]);
}

/** True when `recent` is far enough from `base` to count as a routine change. */
export function isDrift(base: NwStat, recent: NwStat, feature: NwFeature): boolean {
  return (
    Math.abs(recent.median - base.median) > DRIFT_MARGIN_MADS * scaled(base, feature)
  );
}

/**
 * Merges freshly rebuilt slot stats into existing baselines. New slots are taken as is;
 * existing slots are replaced unless the change is a drift, which needs an explicit
 * accept (see findDrift).
 */
export function mergeRebuild(
  deviceId: string,
  existing: readonly NwBaselineRow[],
  rebuilt: readonly NwSlotStat[],
  nowIso: string
): NwBaselineRow[] {
  const current = new Map<string, NwBaselineRow>();
  for (const row of existing) {
    if (isFeature(row.feature)) current.set(slotKey(row.feature, row.hour_of_week), row);
  }
  const out: NwBaselineRow[] = [];
  for (const s of rebuilt) {
    const old = current.get(slotKey(s.feature, s.hour_of_week));
    if (old && old.n >= MIN_SLOT_SAMPLES && isDrift(old, s, s.feature)) continue;
    out.push({
      device_id: deviceId,
      feature: s.feature,
      hour_of_week: s.hour_of_week,
      median: s.median,
      mad: s.mad,
      n: s.n,
      updated_at: nowIso,
    });
  }
  return out;
}

/** Slots whose recent behaviour has drifted from the stored baseline. */
export function findDrift(
  deviceId: string,
  existing: readonly NwBaselineRow[],
  recent: readonly NwSlotStat[]
): NwDriftItem[] {
  const current = new Map<string, NwBaselineRow>();
  for (const row of existing) {
    if (isFeature(row.feature)) current.set(slotKey(row.feature, row.hour_of_week), row);
  }
  const out: NwDriftItem[] = [];
  for (const s of recent) {
    if (s.n < MIN_SLOT_SAMPLES) continue;
    const old = current.get(slotKey(s.feature, s.hour_of_week));
    if (!old || old.n < MIN_SLOT_SAMPLES) continue;
    if (!isDrift(old, s, s.feature)) continue;
    out.push({
      device_id: deviceId,
      hour_of_week: s.hour_of_week,
      feature: s.feature,
      baselineMedian: old.median,
      recentMedian: s.median,
      recentMad: s.mad,
      n: s.n,
    });
  }
  return out;
}
