import 'server-only';

import type {
  NwBaselineRow,
  NwContextRow,
  NwDeviceRow,
  NwEventRow,
  NwIngestPayload,
  NwIngestResult,
  NwRole,
  NwRuleRow,
  NwTier,
  TablesInsert,
} from '@/lib/types';

import { aggregateFrames } from './aggregate';
import {
  buildColdModel,
  buildModel,
  incrementalUpdate,
  isFeature,
  mergeRebuild,
  scoreReading,
  type BaselineModel,
} from './baseline';
import {
  AGREEMENT_WINDOW_MS,
  ARRIVAL_WINDOW_MS,
  CACHE_TTL_MS,
  CALIBRATION_MIN_SECONDS,
  CALIBRATION_MS,
  COLD_START_NIGHTS,
  DETECTION_MODE,
  ENTRANCE_LOOKBACK_MS,
  ESCALATE_AFTER_MS,
  EVENT_MERGE_MS,
  FEATURES,
  NIGHT_END_HOUR,
  NIGHT_MIN_SECONDS,
  RULE_Z_THRESHOLD,
  Z_THRESHOLD,
} from './constants';
import {
  CONTEXT_DOWNGRADE,
  CONTEXT_UPGRADE,
  fuse,
  initialStatus,
  isTier,
  maxTier,
  ruleAction,
  ruleMatches,
  tierRank,
} from './fusion';
import type { NightWatchStore } from './store';
import { round } from './stats';
import { hourOfWeek, nightKey, serverTimeZone, toIso } from './time';

// ---------------------------------------------------------------------------
// Per-process caches (on globalThis so they survive dev reloads)
// ---------------------------------------------------------------------------

interface NightTracker {
  base: number;
  seededDate: string | null;
  seededUntil: number;
  counts: Map<string, number>;
}

interface ModelEntry {
  model: BaselineModel | null;
  rows: NwBaselineRow[];
  builtAt: number;
  /** Cold models refresh once the device has this many more seconds. */
  rowsSince: number;
  rowsAtBuild: number;
}

/** Instant mode: the background-noise scan of a device's current sensor session. */
interface SessionEntry {
  startedAt: number;
  model: BaselineModel;
}

interface EngineCache {
  nights: Map<string, NightTracker>;
  models: Map<string, ModelEntry>;
  sessions: Map<string, SessionEntry>;
}

declare global {
  var __nightWatchEngine: EngineCache | undefined;
}

function cache(): EngineCache {
  globalThis.__nightWatchEngine ??= {
    nights: new Map(),
    models: new Map(),
    sessions: new Map(),
  };
  globalThis.__nightWatchEngine.sessions ??= new Map();
  return globalThis.__nightWatchEngine;
}

export function invalidateModel(deviceId?: string) {
  if (deviceId) cache().models.delete(deviceId);
  else cache().models.clear();
}

const EPOCH = '2000-01-01T00:00:00.000Z';
const farFuture = () => toIso(Date.now() + 86_400_000);

export function asRole(role: string): NwRole {
  return role === 'entrance' ? 'entrance' : 'interior';
}

function asTier(value: string): NwTier {
  return isTier(value) ? value : 'log';
}

// ---------------------------------------------------------------------------
// Nights and models
// ---------------------------------------------------------------------------

async function tracker(store: NightWatchStore, deviceId: string): Promise<NightTracker> {
  const existing = cache().nights.get(deviceId);
  if (existing) return existing;
  const [nights, latest] = await Promise.all([
    store.deviceNights(serverTimeZone(), NIGHT_MIN_SECONDS),
    store.latestReading(deviceId),
  ]);
  const seededUntil = latest ? Date.parse(latest.ts) : 0;
  const t: NightTracker = {
    base: nights.find((n) => n.device_id === deviceId)?.nights ?? 0,
    seededDate: latest ? nightKey(seededUntil, NIGHT_END_HOUR) : null,
    seededUntil,
    counts: new Map(),
  };
  cache().nights.set(deviceId, t);
  return t;
}

function trackNights(t: NightTracker, seconds: readonly { t: number }[]) {
  for (const s of seconds) {
    if (s.t <= t.seededUntil) continue;
    const key = nightKey(s.t, NIGHT_END_HOUR);
    if (!key || key === t.seededDate) continue;
    t.counts.set(key, (t.counts.get(key) ?? 0) + 1);
  }
}

function nightsOf(t: NightTracker): number {
  return t.base + [...t.counts.values()].filter((n) => n >= NIGHT_MIN_SECONDS).length;
}

/** Nights of data per device, for the "Learning: N of 3 nights" readout. */
export async function deviceNights(store: NightWatchStore): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  for (const n of await store.deviceNights(serverTimeZone(), NIGHT_MIN_SECONDS)) {
    out.set(n.device_id, n.nights);
  }
  // Prefer the live tracker where it has seen more.
  for (const [id, t] of cache().nights)
    out.set(id, Math.max(out.get(id) ?? 0, nightsOf(t)));
  return out;
}

async function getModel(
  store: NightWatchStore,
  deviceId: string,
  nights: number,
  newRows: number
): Promise<ModelEntry> {
  const c = cache();
  const entry = c.models.get(deviceId);
  if (entry) {
    entry.rowsSince += newRows;
    const coldStale =
      entry.model?.cold !== false &&
      (Date.now() - entry.builtAt > CACHE_TTL_MS ||
        entry.rowsSince > Math.max(600, entry.rowsAtBuild));
    const graduated = entry.model?.cold !== false && nights >= COLD_START_NIGHTS;
    if (!coldStale && !graduated) return entry;
  }

  let next: ModelEntry;
  if (nights >= COLD_START_NIGHTS) {
    let rows = await store.getBaselines(deviceId);
    if (rows.length === 0) rows = await rebuildBaselines(store, deviceId);
    next = {
      model: buildModel(rows),
      rows,
      builtAt: Date.now(),
      rowsSince: 0,
      rowsAtBuild: 0,
    };
  } else {
    const stats = await store.deviceStats(deviceId, EPOCH, farFuture());
    const n = stats[0]?.n ?? 0;
    next = {
      model: n >= 60 ? buildColdModel(stats) : null,
      rows: [],
      builtAt: Date.now(),
      rowsSince: 0,
      rowsAtBuild: n,
    };
  }
  c.models.set(deviceId, next);
  return next;
}

/**
 * Rebuilds a device's baselines from history, using only confirmed-normal data: the
 * SQL excludes every second within 5 minutes of an event that isn't confirmed_me or
 * auto_logged. Slots that drifted keep their old values until explicitly accepted.
 */
export async function rebuildBaselines(
  store: NightWatchStore,
  deviceId: string
): Promise<NwBaselineRow[]> {
  const [existing, stats] = await Promise.all([
    store.getBaselines(deviceId),
    store.slotStats(deviceId, serverTimeZone(), EPOCH, farFuture(), true),
  ]);
  const rows = mergeRebuild(deviceId, existing, stats, new Date().toISOString());
  await store.upsertBaselines(rows);
  invalidateModel(deviceId);
  return store.getBaselines(deviceId);
}

export async function rebuildAll(store: NightWatchStore): Promise<number> {
  const devices = await store.listDevices();
  let slots = 0;
  for (const d of devices) slots += (await rebuildBaselines(store, d.id)).length;
  return slots;
}

/** "Accept as new normal": replaces one slot with its recent statistics. */
export async function acceptDrift(
  store: NightWatchStore,
  deviceId: string,
  hourOfWeekSlot: number,
  recentDays: number
): Promise<void> {
  const from = toIso(Date.now() - recentDays * 86_400_000);
  const stats = await store.slotStats(
    deviceId,
    serverTimeZone(),
    from,
    farFuture(),
    true
  );
  const now = new Date().toISOString();
  await store.upsertBaselines(
    stats
      .filter((s) => s.hour_of_week === hourOfWeekSlot)
      .map((s) => ({
        device_id: deviceId,
        feature: s.feature,
        hour_of_week: s.hour_of_week,
        median: s.median,
        mad: s.mad,
        n: s.n,
        updated_at: now,
      }))
  );
  invalidateModel(deviceId);
}

// ---------------------------------------------------------------------------
// Instant mode: background-noise scan per sensor session
// ---------------------------------------------------------------------------

/**
 * Median/MAD of the first CALIBRATION_MS of this session, or null while the scan is
 * still running (or has too few seconds to trust). A new session (the sensor was
 * restarted) scans again.
 */
async function sessionModel(
  store: NightWatchStore,
  deviceId: string,
  startedAt: number,
  latestMs: number
): Promise<BaselineModel | null> {
  const calibrationEnd = startedAt + CALIBRATION_MS;
  if (latestMs < calibrationEnd) return null;
  const cached = cache().sessions.get(deviceId);
  if (cached && cached.startedAt === startedAt) return cached.model;
  const stats = await store.deviceStats(
    deviceId,
    toIso(startedAt),
    toIso(calibrationEnd)
  );
  if ((stats[0]?.n ?? 0) < CALIBRATION_MIN_SECONDS) return null;
  const model = buildColdModel(stats);
  cache().sessions.set(deviceId, { startedAt, model });
  return model;
}

/** Session start reported by the sensor, else the first second we've seen this run. */
function sessionStart(
  deviceId: string,
  reported: number | undefined,
  firstMs: number
): number {
  if (reported !== undefined) return reported;
  return cache().sessions.get(deviceId)?.startedAt ?? firstMs;
}

// ---------------------------------------------------------------------------
// Ingest
// ---------------------------------------------------------------------------

interface ScoredRow {
  insert: TablesInsert<'nw_readings'>;
  motion: number;
  rms_peak: number;
  band_mid: number;
  flux: number;
  ms: number;
  how: number;
  zp: number;
  zm: number;
}

export async function ingest(
  store: NightWatchStore,
  payload: NwIngestPayload
): Promise<NwIngestResult & { device: NwDeviceRow | null }> {
  const now = new Date();
  const { device } = payload;
  const simulated = payload.simulated ?? false;

  // Room, role and name are owned by the dashboard once a device exists.
  const known = (await store.listDevices()).find((d) => d.id === device.id) ?? null;
  await store.upsertDevice({
    id: device.id,
    name: known?.name ?? device.name,
    room: known?.room ?? device.room,
    role: known?.role ?? device.role,
    ...(device.capabilities ? { capabilities: device.capabilities } : {}),
    ...(device.health ? { health: device.health } : {}),
    last_seen_at: now.toISOString(),
  });
  const room = known?.room ?? device.room;
  const role = asRole(known?.role ?? device.role);

  const seconds = aggregateFrames(payload.frames);
  if (seconds.length === 0) {
    await escalate(store, now.getTime());
    return { ok: true, seconds: 0, events: 0, device: known };
  }

  const instant = DETECTION_MODE === 'instant';
  let entry: ModelEntry | null = null;
  let model: BaselineModel | null;
  let calibrationEnd = 0;
  if (instant) {
    const startedAt = sessionStart(device.id, device.health?.startedAt, seconds[0].t);
    calibrationEnd = startedAt + CALIBRATION_MS;
    model = await sessionModel(
      store,
      device.id,
      startedAt,
      seconds[seconds.length - 1].t
    );
  } else {
    const t = await tracker(store, device.id);
    trackNights(t, seconds);
    entry = await getModel(store, device.id, nightsOf(t), seconds.length);
    model = entry.model;
  }

  const rows: ScoredRow[] = seconds.map((s) => {
    const how = hourOfWeek(s.t);
    // Seconds inside the background scan are the baseline, never events.
    const { zPassive, zMotion } =
      instant && s.t < calibrationEnd
        ? { zPassive: 0, zMotion: 0 }
        : scoreReading(model, s, how);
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
        mode: payload.mode,
        simulated,
        z_passive: round(zPassive, 3),
        z_motion: round(zMotion, 3),
      },
      rms_peak: s.rms_peak,
      band_mid: s.band_mid,
      flux: s.flux,
      motion: s.motion,
      ms: s.t,
      how,
      zp: zPassive,
      zm: zMotion,
    };
  });

  await store.insertReadings(rows.map((r) => r.insert));

  const { created, alerted } = await detect(store, {
    deviceId: device.id,
    room,
    role,
    rows,
    model,
    simulated,
    instant,
  });

  if (entry && model && !model.cold && !alerted) await learn(store, entry, rows);
  await escalate(store, now.getTime());

  return { ok: true, seconds: rows.length, events: created, device: known };
}

/** Clipped incremental update from quiet seconds only. Never from hits. */
async function learn(store: NightWatchStore, entry: ModelEntry, rows: ScoredRow[]) {
  if (!entry.model) return;
  const byKey = new Map<string, NwBaselineRow>();
  for (const r of entry.rows) byKey.set(`${r.feature}:${r.hour_of_week}`, r);
  const touched = new Map<string, NwBaselineRow>();
  for (const r of rows) {
    if (Math.max(r.zp, r.zm) >= RULE_Z_THRESHOLD) continue;
    for (const f of FEATURES) {
      const key = `${f}:${r.how}`;
      const row = byKey.get(key);
      if (!row || !isFeature(row.feature)) continue;
      const x = r[f];
      const next = incrementalUpdate(row, x, f);
      row.median = next.median;
      row.mad = next.mad;
      row.n = next.n;
      row.updated_at = new Date().toISOString();
      entry.model.slots.set(key, { median: row.median, mad: row.mad, n: row.n });
      touched.set(key, row);
    }
  }
  if (touched.size > 0) await store.upsertBaselines([...touched.values()]);
}

async function escalate(store: NightWatchStore, nowMs: number) {
  await store.escalateStale(toIso(nowMs - ESCALATE_AFTER_MS));
}

interface DetectInput {
  deviceId: string;
  room: string;
  role: NwRole;
  rows: ScoredRow[];
  model: BaselineModel | null;
  simulated: boolean;
  instant: boolean;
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

function pickRule(
  rules: readonly NwRuleRow[],
  room: string,
  ms: number
): NwRuleRow | null {
  const matching = rules.filter((r) => ruleMatches(r, room, ms));
  if (matching.length === 0) return null;
  return matching.reduce((a, b) =>
    tierRank(ruleAction(b)) > tierRank(ruleAction(a)) ? b : a
  );
}

/** Start of the earliest arrival/late window covering `ms`, or null. */
function contextStart(contexts: readonly NwContextRow[], ms: number): number | null {
  let start: number | null = null;
  for (const c of contexts) {
    const a = Date.parse(c.starts_at);
    if (a <= ms && ms <= Date.parse(c.ends_at))
      start = start === null ? a : Math.min(start, a);
  }
  return start;
}

interface EventContext {
  arrival: boolean;
  entranceFirst: boolean;
}

/** Context decided at an event's first second, recovered from its stored note. */
function contextFromNote(e: NwEventRow): EventContext | null {
  if (e.context === CONTEXT_DOWNGRADE) return { arrival: true, entranceFirst: true };
  if (e.context === CONTEXT_UPGRADE) return { arrival: false, entranceFirst: false };
  return null;
}

/** Turns scored seconds into events (new or merged into the device's open event). */
async function detect(
  store: NightWatchStore,
  input: DetectInput
): Promise<{ created: number; alerted: boolean }> {
  const candidates = input.rows.filter((r) => Math.max(r.zp, r.zm) >= RULE_Z_THRESHOLD);
  if (candidates.length === 0) return { created: 0, alerted: false };

  const first = candidates[0].ms;
  const last = candidates[candidates.length - 1].ms;
  const lookback = Math.max(ENTRANCE_LOOKBACK_MS, ARRIVAL_WINDOW_MS, AGREEMENT_WINDOW_MS);
  const [devices, rules, contexts, hits, recent] = await Promise.all([
    store.listDevices(),
    store.listRules(),
    store.listContext(toIso(first), toIso(last)),
    store.hitsBetween(
      toIso(first - lookback),
      toIso(last + AGREEMENT_WINDOW_MS),
      Z_THRESHOLD
    ),
    store.listEvents({ deviceId: input.deviceId, to: toIso(last + 1), limit: 1 }),
  ]);

  const roleOf = new Map(devices.map((d) => [d.id, asRole(d.role)]));
  const hasEntranceDevice = devices.some((d) => asRole(d.role) === 'entrance');
  const others = hits
    .filter((h) => h.device_id !== input.deviceId)
    .map((h) => ({ id: h.device_id, ms: Date.parse(h.ts) }))
    .sort((a, b) => a.ms - b.ms);
  const otherMs = others.map((h) => h.ms);
  const entranceMs = others
    .filter((h) => roleOf.get(h.id) === 'entrance')
    .map((h) => h.ms);

  const contextAt = (ms: number): EventContext => {
    const win = contextStart(contexts, ms);
    if (input.role === 'entrance') return { arrival: win !== null, entranceFirst: true };
    // Inside an arrival window, entrance activity any time since the window opened
    // (at most 15 minutes back) counts; otherwise only the previous 60 s.
    const since =
      win === null
        ? ms - ENTRANCE_LOOKBACK_MS
        : Math.max(ms - ARRIVAL_WINDOW_MS, Math.min(win, ms - ENTRANCE_LOOKBACK_MS));
    const fired = lowerBound(entranceMs, ms) - lowerBound(entranceMs, since) > 0;
    return { arrival: win !== null, entranceFirst: fired };
  };

  let open: NwEventRow | null = recent[0] ?? null;
  // Context is decided when an event starts; merged seconds inherit it.
  let openContext: EventContext | null = open ? contextFromNote(open) : null;
  let dirty = false;
  let created = 0;
  let alerted = false;

  const isOpen = (e: NwEventRow | null, ms: number): e is NwEventRow =>
    e !== null &&
    e.resolved_at === null &&
    e.status !== 'confirmed_me' &&
    e.status !== 'denied' &&
    ms - Date.parse(e.last_ts) <= EVENT_MERGE_MS &&
    ms >= Date.parse(e.ts);

  const flush = async () => {
    if (open && dirty) {
      await store.updateEvent(open.id, {
        last_ts: open.last_ts,
        tier: open.tier,
        raw_tier: open.raw_tier,
        status: open.status,
        z_passive: open.z_passive,
        z_motion: open.z_motion,
        sensors_agreed: open.sensors_agreed,
        reason: open.reason,
        context: open.context,
        rule: open.rule,
        escalates: open.escalates,
      });
    }
    dirty = false;
  };

  for (const r of candidates) {
    const lo = lowerBound(otherMs, r.ms - AGREEMENT_WINDOW_MS);
    const hi = lowerBound(otherMs, r.ms + AGREEMENT_WINDOW_MS + 1);
    const agreeing = [...new Set(others.slice(lo, hi).map((h) => h.id))];
    const merging = isOpen(open, r.ms);
    const ctx = (merging ? openContext : null) ?? contextAt(r.ms);

    const result = fuse({
      role: input.role,
      zPassive: r.zp,
      zMotion: r.zm,
      dead: input.model !== null && !input.model.cold && input.model.dead.has(r.how),
      coldStart: input.model === null || input.model.cold,
      instant: input.instant,
      rule: pickRule(rules, input.room, r.ms),
      agreeing,
      arrivalWindow: ctx.arrival,
      entranceFirst: ctx.entranceFirst,
      hasEntranceDevice,
    });
    if (!result) continue;
    if (result.tier !== 'log') alerted = true;

    if (merging && open) {
      openContext = ctx;
      open.last_ts = toIso(r.ms);
      open.z_passive = round(Math.max(open.z_passive ?? 0, r.zp), 3);
      open.z_motion = round(Math.max(open.z_motion ?? 0, r.zm), 3);
      open.sensors_agreed = [...new Set([...open.sensors_agreed, ...agreeing])];
      const cur = asTier(open.tier);
      if (tierRank(result.tier) > tierRank(cur)) {
        open.tier = result.tier;
        open.raw_tier = maxTier(asTier(open.raw_tier), result.rawTier);
        open.status = initialStatus(result.tier);
        open.reason = result.reason;
        open.context = result.context;
        open.rule = result.rule ?? open.rule;
        open.escalates = result.escalates;
      }
      dirty = true;
      continue;
    }

    await flush();
    openContext = ctx;
    open = await store.insertEvent({
      device_id: input.deviceId,
      ts: toIso(r.ms),
      last_ts: toIso(r.ms),
      tier: result.tier,
      raw_tier: result.rawTier,
      z_passive: round(r.zp, 3),
      z_motion: round(r.zm, 3),
      rule: result.rule,
      sensors_agreed: agreeing,
      context: result.context,
      reason: result.reason,
      escalates: result.escalates,
      status: initialStatus(result.tier),
      simulated: input.simulated,
    });
    created++;
  }
  await flush();
  return { created, alerted };
}

/** Marks the next window as resident arriving (or coming home late). */
export async function addContext(
  store: NightWatchStore,
  kind: 'arrival' | 'late',
  startMs: number,
  lengthMs: number,
  simulated: boolean
): Promise<{ starts_at: string; ends_at: string }> {
  const row = {
    kind,
    starts_at: toIso(startMs),
    ends_at: toIso(startMs + lengthMs),
    simulated,
  };
  await store.insertContext(row);
  return row;
}
