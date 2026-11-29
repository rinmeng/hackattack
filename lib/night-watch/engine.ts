import 'server-only';

import type {
  NwDeviceRow,
  NwEventRow,
  NwIngestPayload,
  NwIngestResult,
  TablesInsert,
} from '@/lib/types';

import { aggregateFrames } from './aggregate';
import { buildNoiseModel, scoreReading, type NoiseModel } from './baseline';
import {
  AGREEMENT_WINDOW_MS,
  CALIBRATION_MIN_SECONDS,
  CALIBRATION_MS,
  EVENT_MERGE_MS,
  Z_THRESHOLD,
} from './constants';
import { round } from './stats';
import type { NightWatchStore } from './store';
import { toIso } from './time';
import { escalate } from './vacation';

// ---------------------------------------------------------------------------
// Background-noise scan per sensor session (cached per process, on globalThis so it
// survives dev reloads)
// ---------------------------------------------------------------------------

interface SessionEntry {
  startedAt: number;
  model: NoiseModel;
}

declare global {
  var __nightWatchSessions: Map<string, SessionEntry> | undefined;
}

function sessions(): Map<string, SessionEntry> {
  globalThis.__nightWatchSessions ??= new Map();
  return globalThis.__nightWatchSessions;
}

/**
 * Median/MAD of the first CALIBRATION_MS of this session, or null while the scan is
 * still running (or has too few seconds to trust). A restarted sensor scans again.
 */
async function sessionModel(
  store: NightWatchStore,
  deviceId: string,
  startedAt: number,
  latestMs: number
): Promise<NoiseModel | null> {
  const calibrationEnd = startedAt + CALIBRATION_MS;
  if (latestMs < calibrationEnd) return null;
  const cached = sessions().get(deviceId);
  if (cached && cached.startedAt === startedAt) return cached.model;
  const stats = await store.deviceStats(
    deviceId,
    toIso(startedAt),
    toIso(calibrationEnd)
  );
  if ((stats[0]?.n ?? 0) < CALIBRATION_MIN_SECONDS) return null;
  const model = buildNoiseModel(stats);
  sessions().set(deviceId, { startedAt, model });
  return model;
}

/**
 * Where the background scan starts: when the sensor started (as it reports), or a later
 * rescan requested from the dashboard. Falls back to the first second seen this run.
 */
function sessionStart(
  deviceId: string,
  reported: number | undefined,
  rescanFrom: string | null,
  firstMs: number
) {
  const started = reported ?? sessions().get(deviceId)?.startedAt ?? firstMs;
  const rescan = rescanFrom ? Date.parse(rescanFrom) : 0;
  return Math.max(started, rescan);
}

/**
 * Rescans the background noise from the dashboard: the scan restarts with the next
 * second each sensor sends (on its own clock). All devices when `deviceId` is omitted.
 */
export async function rescan(store: NightWatchStore, deviceId?: string): Promise<number> {
  const devices = (await store.listDevices()).filter(
    (d) => !deviceId || d.id === deviceId
  );
  for (const d of devices) {
    const latest = await store.latestReading(d.id);
    const from = latest ? Date.parse(latest.ts) + 1000 : Date.now();
    await store.setBaselineFrom(d.id, toIso(from));
    sessions().delete(d.id);
  }
  return devices.length;
}

// ---------------------------------------------------------------------------
// Ingest
// ---------------------------------------------------------------------------

interface ScoredRow {
  insert: TablesInsert<'nw_readings'>;
  ms: number;
  zp: number;
  zm: number;
}

export async function ingest(
  store: NightWatchStore,
  payload: NwIngestPayload
): Promise<NwIngestResult & { device: NwDeviceRow | null; scanUntil: number | null }> {
  const { device } = payload;
  const simulated = payload.simulated ?? false;
  const known = (await store.listDevices()).find((d) => d.id === device.id) ?? null;

  await store.upsertDevice({
    id: device.id,
    name: device.name,
    room: device.room,
    role: device.role,
    ...(device.capabilities ? { capabilities: device.capabilities } : {}),
    ...(device.health ? { health: device.health } : {}),
    last_seen_at: new Date().toISOString(),
  });

  const seconds = aggregateFrames(payload.frames);
  if (seconds.length === 0) {
    return { ok: true, seconds: 0, events: 0, device: null, scanUntil: null };
  }

  let startedAt = sessionStart(
    device.id,
    device.health?.startedAt,
    known?.baseline_from ?? null,
    seconds[0].t
  );
  // A rescan requested while the sensor was offline: its window passed with no data,
  // so scan from the first second it sends now instead.
  const rescanned = known?.baseline_from ? Date.parse(known.baseline_from) : null;
  if (
    rescanned === startedAt &&
    seconds[0].t > startedAt + CALIBRATION_MS &&
    sessions().get(device.id)?.startedAt !== startedAt
  ) {
    const stats = await store.deviceStats(
      device.id,
      toIso(startedAt),
      toIso(startedAt + CALIBRATION_MS)
    );
    if ((stats[0]?.n ?? 0) < CALIBRATION_MIN_SECONDS) {
      startedAt = seconds[0].t;
      await store.setBaselineFrom(device.id, toIso(startedAt));
    }
  }
  const calibrationEnd = startedAt + CALIBRATION_MS;
  const model = await sessionModel(
    store,
    device.id,
    startedAt,
    seconds[seconds.length - 1].t
  );

  const rows: ScoredRow[] = seconds.map((s) => {
    // Seconds inside the background scan are the baseline, never events.
    const { zPassive, zMotion } =
      s.t < calibrationEnd ? { zPassive: 0, zMotion: 0 } : scoreReading(model, s);
    return {
      insert: {
        device_id: device.id,
        ts: toIso(s.t),
        rms_mean: round(s.rms_mean, 3),
        rms_peak: round(s.rms_peak, 3),
        band_low: round(s.band_low, 3),
        band_mid: round(s.band_mid, 3),
        band_high: round(s.band_high, 3),
        flux: round(s.flux, 5),
        motion: round(s.motion, 3),
        velocity: round(s.velocity, 3),
        noise: s.noise,
        mode: payload.mode,
        simulated,
        z_passive: round(zPassive, 3),
        z_motion: round(zMotion, 3),
      },
      ms: s.t,
      zp: zPassive,
      zm: zMotion,
    };
  });

  await store.insertReadings(rows.map((r) => r.insert));
  // The vacation call names the device the way the dashboard does.
  const room = known?.display_name ?? device.room;
  const created = await detect(
    store,
    { id: device.id, room },
    rows,
    simulated,
    startedAt
  );
  return {
    ok: true,
    seconds: rows.length,
    events: created,
    device: null,
    scanUntil: calibrationEnd,
  };
}

// ---------------------------------------------------------------------------
// Detection: any sonar motion above the scan becomes (or extends) a "Was this you?" event
// ---------------------------------------------------------------------------

function describe(zPassive: number, agreeing: number): string {
  const what =
    zPassive >= Z_THRESHOLD
      ? 'sonar motion, with sound, above the background'
      : 'sonar motion above the background';
  return agreeing > 0 ? `${what}; ${agreeing + 1} sensors saw it within 10 s` : what;
}

function lowerBound(arr: readonly number[], target: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * True while an event is unanswered, its activity is still going, and it belongs to the
 * current scan (a rescan always starts fresh events).
 */
function isOpen(e: NwEventRow | null, ms: number, scanStart: number): e is NwEventRow {
  return (
    e !== null &&
    e.resolved_at === null &&
    e.status === 'pending' &&
    Date.parse(e.ts) >= scanStart &&
    ms >= Date.parse(e.ts) &&
    ms - Date.parse(e.last_ts) <= EVENT_MERGE_MS
  );
}

async function detect(
  store: NightWatchStore,
  { id: deviceId, room }: { id: string; room: string },
  rows: ScoredRow[],
  simulated: boolean,
  scanStart: number
): Promise<number> {
  // Only ultrasonic sonar motion triggers; sound is too easily set off by noise.
  const hits = rows.filter((r) => r.zm >= Z_THRESHOLD);
  if (hits.length === 0) return 0;

  const first = hits[0].ms;
  const last = hits[hits.length - 1].ms;
  const [otherHits, recent] = await Promise.all([
    store.hitsBetween(
      toIso(first - AGREEMENT_WINDOW_MS),
      toIso(last + AGREEMENT_WINDOW_MS),
      Z_THRESHOLD
    ),
    store.listEvents({ deviceId, to: toIso(last + 1), limit: 1 }),
  ]);
  const others = otherHits
    .filter((h) => h.device_id !== deviceId)
    .map((h) => ({ id: h.device_id, ms: Date.parse(h.ts) }))
    .sort((a, b) => a.ms - b.ms);
  const otherMs = others.map((h) => h.ms);

  let open: NwEventRow | null = recent[0] ?? null;
  let dirty = false;
  let created = 0;

  const flush = async () => {
    if (open && dirty) {
      await store.updateEvent(open.id, {
        last_ts: open.last_ts,
        z_passive: open.z_passive,
        z_motion: open.z_motion,
        sensors_agreed: open.sensors_agreed,
        reason: open.reason,
      });
    }
    dirty = false;
  };

  for (const r of hits) {
    const lo = lowerBound(otherMs, r.ms - AGREEMENT_WINDOW_MS);
    const hi = lowerBound(otherMs, r.ms + AGREEMENT_WINDOW_MS + 1);
    const agreeing = [...new Set(others.slice(lo, hi).map((h) => h.id))];

    if (isOpen(open, r.ms, scanStart)) {
      open.last_ts = toIso(r.ms);
      open.z_passive = round(Math.max(open.z_passive ?? 0, r.zp), 3);
      open.z_motion = round(Math.max(open.z_motion ?? 0, r.zm), 3);
      open.sensors_agreed = [...new Set([...open.sensors_agreed, ...agreeing])];
      open.reason = describe(open.z_passive, open.sensors_agreed.length);
      dirty = true;
      continue;
    }

    await flush();
    open = await store.insertEvent({
      device_id: deviceId,
      ts: toIso(r.ms),
      last_ts: toIso(r.ms),
      tier: 'notify',
      raw_tier: 'notify',
      z_passive: round(r.zp, 3),
      z_motion: round(r.zm, 3),
      sensors_agreed: agreeing,
      reason: describe(r.zp, agreeing.length),
      status: 'pending',
      simulated,
    });
    await escalate(open, room);
    created++;
  }
  await flush();
  return created;
}
