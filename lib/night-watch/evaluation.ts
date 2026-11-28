// Evaluation: labels vs scores, ROC, fusion comparison, alert burden, walk tests and
// the baseline-poisoning test. Pure.

import type {
  NwConfusion,
  NwDeviceRow,
  NwEventRow,
  NwFusionRow,
  NwLabelRow,
  NwMinuteScore,
  NwPoisoningResult,
  NwRocPoint,
  NwStat,
  NwWalkSeries,
  NwWalkTestRow,
  NwWeeklyAlerts,
} from '@/lib/types';

import { incrementalUpdate } from './baseline';
import { MAD_FLOOR, ROC_THRESHOLDS, Z_THRESHOLD } from './constants';
import { mean, robustZ, round, stdDev } from './stats';

const MINUTE = 60_000;

/** device:minute keys covered by a ground-truth label for that device's room. */
export function labelledMinutes(
  labels: readonly NwLabelRow[],
  devices: readonly NwDeviceRow[]
): Set<string> {
  const out = new Set<string>();
  for (const l of labels) {
    const room = l.room.trim().toLowerCase();
    const ids = devices
      .filter((d) => d.room.trim().toLowerCase() === room)
      .map((d) => d.id);
    const from = Math.floor(Date.parse(l.starts_at) / MINUTE) * MINUTE;
    const to = Date.parse(l.ends_at);
    for (let m = from; m <= to; m += MINUTE) for (const id of ids) out.add(`${id}:${m}`);
  }
  return out;
}

export type ScoreFn = (s: NwMinuteScore) => number;

export const SCORE_FNS: Record<'passive' | 'sonar' | 'either' | 'both', ScoreFn> = {
  passive: (s) => s.z_passive,
  sonar: (s) => s.z_motion,
  either: (s) => Math.max(s.z_passive, s.z_motion),
  both: (s) => Math.min(s.z_passive, s.z_motion),
};

export function confusion(
  scores: readonly NwMinuteScore[],
  positives: ReadonlySet<string>,
  threshold: number,
  fn: ScoreFn = SCORE_FNS.either
): NwConfusion {
  let tp = 0;
  let fp = 0;
  let fn_ = 0;
  let tn = 0;
  for (const s of scores) {
    const actual = positives.has(`${s.device_id}:${s.minute}`);
    const predicted = fn(s) >= threshold;
    if (actual && predicted) tp++;
    else if (!actual && predicted) fp++;
    else if (actual) fn_++;
    else tn++;
  }
  return {
    tp,
    fp,
    fn: fn_,
    tn,
    precision: tp + fp > 0 ? round(tp / (tp + fp), 3) : 0,
    recall: tp + fn_ > 0 ? round(tp / (tp + fn_), 3) : 0,
  };
}

export function roc(
  scores: readonly NwMinuteScore[],
  positives: ReadonlySet<string>,
  fn: ScoreFn = SCORE_FNS.either
): NwRocPoint[] {
  return [...ROC_THRESHOLDS]
    .sort((a, b) => b - a)
    .map((threshold) => {
      const c = confusion(scores, positives, threshold, fn);
      return {
        threshold,
        tpr: c.tp + c.fn > 0 ? round(c.tp / (c.tp + c.fn), 3) : 0,
        fpr: c.fp + c.tn > 0 ? round(c.fp / (c.fp + c.tn), 4) : 0,
      };
    });
}

/** Passive only vs sonar only vs either vs both agreeing, at the operating threshold. */
export function fusionComparison(
  scores: readonly NwMinuteScore[],
  positives: ReadonlySet<string>,
  sonarDevices: ReadonlySet<string>
): NwFusionRow[] {
  const sonarScores = scores.filter((s) => sonarDevices.has(s.device_id));
  const rows: [string, readonly NwMinuteScore[], ScoreFn][] = [
    ['Passive only', scores, SCORE_FNS.passive],
    ['Sonar only', sonarScores, SCORE_FNS.sonar],
    ['Either (fused)', scores, SCORE_FNS.either],
    ['Both agree', sonarScores, SCORE_FNS.both],
  ];
  return rows.map(([sensor, list, fn]) => {
    const c = confusion(list, positives, Z_THRESHOLD, fn);
    const f1 =
      c.precision + c.recall > 0
        ? (2 * c.precision * c.recall) / (c.precision + c.recall)
        : 0;
    return { sensor, precision: c.precision, recall: c.recall, f1: round(f1, 3) };
  });
}

function weekStart(ms: number): string {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/**
 * Alerts (notify or escalate) per week: before context, after context, and after
 * the resident's "this was me" confirmations.
 */
export function weeklyAlerts(events: readonly NwEventRow[]): NwWeeklyAlerts[] {
  const weeks = new Map<string, NwWeeklyAlerts>();
  for (const e of events) {
    const week = weekStart(Date.parse(e.ts));
    const w = weeks.get(week) ?? { week, raw: 0, afterContext: 0, afterConfirmations: 0 };
    if (e.raw_tier !== 'log') w.raw++;
    if (e.tier !== 'log') {
      w.afterContext++;
      if (e.status !== 'confirmed_me') w.afterConfirmations++;
    }
    weeks.set(week, w);
  }
  return [...weeks.values()].sort((a, b) => a.week.localeCompare(b.week));
}

/** Detection rate per distance (0.5 m buckets) and sensor. */
export function walkSeries(tests: readonly NwWalkTestRow[]): NwWalkSeries[] {
  const buckets = new Map<number, Record<'passive' | 'sonar' | 'fused', boolean[]>>();
  for (const t of tests) {
    const d = Math.round(t.distance_m * 2) / 2;
    const b = buckets.get(d) ?? { passive: [], sonar: [], fused: [] };
    if (t.sensor === 'passive' || t.sensor === 'sonar' || t.sensor === 'fused') {
      b[t.sensor].push(t.detected);
    }
    buckets.set(d, b);
  }
  const rate = (xs: boolean[]) =>
    xs.length > 0 ? round(xs.filter(Boolean).length / xs.length, 2) : null;
  return [...buckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([distance, b]) => ({
      distance,
      passive: rate(b.passive),
      sonar: rate(b.sonar),
      fused: rate(b.fused),
    }));
}

// ---------------------------------------------------------------------------
// Poisoning test
// ---------------------------------------------------------------------------

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Injects 3 nights of 3 am activity into a copy of a 03:00 rms_peak baseline, then
 * scores a 4th night with the same activity against:
 * - a naive baseline: mean and standard deviation of the last 3 nights, all data in;
 * - the safe baseline: median/MAD, seconds that scored as hits never learned (they'd be
 *   unconfirmed events), and clipped incremental updates for the rest.
 */
export function poisoningTest(base: NwStat, seed = 7): NwPoisoningResult {
  const rand = mulberry32(seed);
  const gauss = () => {
    const u = Math.max(rand(), 1e-9);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
  };
  const noise = Math.max(base.mad, 0.5) * 1.4826;
  const night = (): number[] =>
    Array.from({ length: 3600 }, (_, s) => {
      const active = s < 25 * 60 && rand() < 0.7;
      return active ? base.median + 28 + gauss() * 3 : base.median + gauss() * noise;
    });

  const poisoned = [night(), night(), night()];
  const all = poisoned.flat();
  const naiveMean = mean(all);
  const naiveStd = Math.max(stdDev(all), MAD_FLOOR.rms_peak);

  let safe: NwStat = { ...base };
  for (const x of all) {
    if (robustZ(x, safe, MAD_FLOOR.rms_peak) >= Z_THRESHOLD) continue;
    safe = incrementalUpdate(safe, x, 'rms_peak');
  }

  const test = night();
  const series: NwPoisoningResult['series'] = [];
  let naiveMaxZ = -Infinity;
  let safeMaxZ = -Infinity;
  for (let m = 0; m < 40; m++) {
    const slice = test.slice(m * 60, m * 60 + 60);
    const naive = Math.max(...slice.map((x) => (x - naiveMean) / naiveStd));
    const robust = Math.max(...slice.map((x) => robustZ(x, safe, MAD_FLOOR.rms_peak)));
    naiveMaxZ = Math.max(naiveMaxZ, naive);
    safeMaxZ = Math.max(safeMaxZ, robust);
    series.push({ minute: m, naive: round(naive, 2), safe: round(robust, 2) });
  }
  return {
    series,
    naiveDetected: naiveMaxZ >= Z_THRESHOLD,
    safeDetected: safeMaxZ >= Z_THRESHOLD,
    naiveMaxZ: round(naiveMaxZ, 2),
    safeMaxZ: round(safeMaxZ, 2),
    threshold: Z_THRESHOLD,
  };
}
