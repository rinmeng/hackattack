import 'server-only';

import type {
  NwActivityPoint,
  NwContextRow,
  NwCoverage,
  NwDeviceLive,
  NwEvaluation,
  NwEventRow,
  NwHeatmapRow,
  NwLabelRow,
  NwRuleRow,
  NwStorageMode,
  NwWalkTestRow,
} from '@/lib/types';

import { isIngestTokenConfigured } from './auth';
import { buildModel, lookup } from './baseline';
import { DASHBOARD_DAYS, Z_THRESHOLD } from './constants';
import { deviceNights } from './engine';
import {
  confusion,
  fusionComparison,
  labelledMinutes,
  roc,
  walkSeries,
  weeklyAlerts,
} from './evaluation';
import { loadDevicesLive } from './live';
import { getStore } from './store';
import { hourOfWeek, toIso } from './time';

export interface DashboardData {
  storage: NwStorageMode;
  tokenConfigured: boolean;
  generatedAt: number;
  devices: NwDeviceLive[];
  events: NwEventRow[];
  rules: NwRuleRow[];
  labels: NwLabelRow[];
  walkTests: NwWalkTestRow[];
  contexts: NwContextRow[];
  heatmap: NwHeatmapRow[];
  activity: NwActivityPoint[];
  coverage: NwCoverage[];
  evaluation: NwEvaluation;
}

const DAY = 86_400_000;
const ACTIVITY_BUCKET_MS = 15 * 60_000;

/** Everything the dashboard tabs render, loaded in one pass. */
export async function loadDashboard(): Promise<DashboardData> {
  const store = getStore();
  const now = Date.now();
  const from = toIso(now - DASHBOARD_DAYS * DAY);
  const to = toIso(now + 60_000);

  const nights = await deviceNights(store);
  const [devices, events, rules, labels, walkTests, contexts, baselines, scores] =
    await Promise.all([
      loadDevicesLive(store, nights),
      store.listEvents({ from, to, limit: 1000 }),
      store.listRules(),
      store.listLabels(from, to),
      store.listWalkTests(),
      store.listContext(toIso(now - 2 * DAY), toIso(now + DAY)),
      store.getBaselines(),
      store.minuteScores(from, to),
    ]);

  const models = new Map(
    devices.map(({ device }) => [
      device.id,
      buildModel(baselines.filter((b) => b.device_id === device.id)),
    ])
  );

  // Patterns: rms_peak median per hour of week, dead slots and event counts.
  const heatmap: NwHeatmapRow[] = devices.map(({ device }) => {
    const model = models.get(device.id) ?? buildModel([]);
    const medians = Array.from({ length: 168 }, (_, how) => {
      const s = lookup(model, 'rms_peak', how);
      return s ? Math.round(s.median * 10) / 10 : null;
    });
    const counts = Array.from({ length: 168 }, () => 0);
    for (const e of events) {
      if (e.device_id === device.id && e.tier !== 'log')
        counts[hourOfWeek(Date.parse(e.ts))]++;
    }
    return {
      device_id: device.id,
      room: device.room,
      medians,
      dead: Array.from({ length: 168 }, (_, how) => model.dead.has(how)),
      events: counts,
      nights: nights.get(device.id) ?? 0,
    };
  });

  // Live: last 24 h, peak level per device in 15-minute buckets.
  const dayAgo = now - DAY;
  const buckets = new Map<number, NwActivityPoint>();
  const minutesWithData = new Map<string, number>();
  for (const s of scores) {
    if (s.minute < dayAgo) continue;
    minutesWithData.set(s.device_id, (minutesWithData.get(s.device_id) ?? 0) + 1);
    const t = Math.floor(s.minute / ACTIVITY_BUCKET_MS) * ACTIVITY_BUCKET_MS;
    const point = buckets.get(t) ?? { t };
    point[s.device_id] = Math.max(point[s.device_id] ?? -120, Math.round(s.rms_peak));
    buckets.set(t, point);
  }
  const activity = [...buckets.values()].sort((a, b) => a.t - b.t);
  const coverage: NwCoverage[] = devices.map(({ device }) => ({
    device_id: device.id,
    room: device.room,
    coverage: Math.min(
      100,
      Math.round(((minutesWithData.get(device.id) ?? 0) / 1440) * 100)
    ),
  }));

  // Evaluation against the labelled entry log. Only normally-empty (dead) slots can
  // raise an alert; busy-hour sound is logged by design, so it isn't scored as a flag.
  const rows = devices.map((d) => d.device);
  const positives = labelledMinutes(labels, rows);
  const scored = scores.map((s) =>
    models.get(s.device_id)?.dead.has(hourOfWeek(s.minute))
      ? s
      : { ...s, z_passive: 0, z_motion: 0 }
  );
  const rocPoints = roc(scored, positives);
  const sonarDevices = new Set(
    devices.filter((d) => d.capabilities?.sonar).map((d) => d.device.id)
  );
  const evaluation: NwEvaluation = {
    labelCount: labels.length,
    minutes: scores.length,
    confusion: confusion(scored, positives, Z_THRESHOLD),
    roc: rocPoints,
    operatingPoint: rocPoints.find((p) => p.threshold === Z_THRESHOLD) ?? null,
    fusion: fusionComparison(scored, positives, sonarDevices),
    weekly: weeklyAlerts(events),
    walk: walkSeries(walkTests),
  };

  return {
    storage: store.mode,
    tokenConfigured: isIngestTokenConfigured(),
    generatedAt: now,
    devices,
    events,
    rules,
    labels,
    walkTests,
    contexts,
    heatmap,
    activity,
    coverage,
    evaluation,
  };
}
