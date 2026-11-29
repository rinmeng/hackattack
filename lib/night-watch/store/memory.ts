import 'server-only';

import type {
  NwDeviceRow,
  NwDeviceStat,
  NwEventRow,
  NwHit,
  NwMinuteScore,
  NwReadingRow,
} from '@/lib/types';

import { FEATURES, MEMORY_MAX_READINGS } from '../constants';
import { robustStat } from '../stats';
import { toIso } from '../time';
import type { EventQuery, NightWatchStore } from './types';

/** Readings for one device, sorted by time, with a parallel array of epoch ms. */
interface Series {
  ms: number[];
  rows: NwReadingRow[];
}

interface MemoryState {
  devices: Map<string, NwDeviceRow>;
  readings: Map<string, Series>;
  total: number;
  events: NwEventRow[];
}

declare global {
  // Kept on globalThis so route handlers and pages share one store, and dev reloads
  // don't wipe it.
  var __nightWatchMemory: MemoryState | undefined;
}

function state(): MemoryState {
  globalThis.__nightWatchMemory ??= {
    devices: new Map(),
    readings: new Map(),
    total: 0,
    events: [],
  };
  return globalThis.__nightWatchMemory;
}

const nowIso = () => new Date().toISOString();
const ms = (iso: string) => Date.parse(iso);
const iso = (value: string) => toIso(Date.parse(value));

/** First index with series.ms[i] >= target. */
function lowerBound(arr: number[], target: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function* rangeOf(series: Series | undefined, from: number, to: number) {
  if (!series) return;
  for (let i = lowerBound(series.ms, from); i < series.ms.length; i++) {
    if (series.ms[i] >= to) break;
    yield series.rows[i];
  }
}

function trim(s: MemoryState) {
  if (s.total <= MEMORY_MAX_READINGS) return;
  for (const series of s.readings.values()) {
    const drop = Math.ceil(series.rows.length * 0.1);
    series.ms.splice(0, drop);
    series.rows.splice(0, drop);
    s.total -= drop;
  }
}

export function createMemoryStore(): NightWatchStore {
  return {
    mode: 'memory',

    async upsertDevice(d) {
      const s = state();
      const old = s.devices.get(d.id);
      s.devices.set(d.id, {
        id: d.id,
        name: d.name,
        room: d.room,
        role: d.role,
        capabilities: d.capabilities ?? old?.capabilities ?? {},
        health: d.health ?? old?.health ?? {},
        last_seen_at: d.last_seen_at ?? old?.last_seen_at ?? null,
        baseline_from: d.baseline_from ?? old?.baseline_from ?? null,
        display_name: d.display_name ?? old?.display_name ?? null,
        created_at: old?.created_at ?? d.created_at ?? nowIso(),
      });
    },

    async setBaselineFrom(deviceId, from) {
      const old = state().devices.get(deviceId);
      if (old)
        state().devices.set(deviceId, { ...old, baseline_from: from ? iso(from) : null });
    },

    async setDisplayName(deviceId, name) {
      const old = state().devices.get(deviceId);
      if (!old) return null;
      const next = { ...old, display_name: name };
      state().devices.set(deviceId, next);
      return next;
    },

    async listDevices() {
      return [...state().devices.values()].sort((a, b) =>
        a.created_at.localeCompare(b.created_at)
      );
    },

    async insertReadings(rows) {
      const s = state();
      for (const r of rows) {
        const t = ms(r.ts);
        const row: NwReadingRow = {
          device_id: r.device_id,
          ts: toIso(t),
          rms_mean: r.rms_mean,
          rms_peak: r.rms_peak,
          band_low: r.band_low,
          band_mid: r.band_mid,
          band_high: r.band_high,
          flux: r.flux,
          motion: r.motion ?? 0,
          velocity: r.velocity ?? 0,
          noise: r.noise ?? 0,
          mode: r.mode,
          simulated: r.simulated ?? false,
          z_passive: r.z_passive ?? null,
          z_motion: r.z_motion ?? null,
        };
        let series = s.readings.get(r.device_id);
        if (!series) {
          series = { ms: [], rows: [] };
          s.readings.set(r.device_id, series);
        }
        const last = series.ms[series.ms.length - 1];
        if (last === undefined || t > last) {
          series.ms.push(t);
          series.rows.push(row);
          s.total++;
          continue;
        }
        const i = lowerBound(series.ms, t);
        if (series.ms[i] === t) {
          series.rows[i] = row;
        } else {
          series.ms.splice(i, 0, t);
          series.rows.splice(i, 0, row);
          s.total++;
        }
      }
      trim(s);
    },

    async latestReading(deviceId) {
      const series = state().readings.get(deviceId);
      return series?.rows[series.rows.length - 1] ?? null;
    },

    async recentReadings(deviceId, from, limit) {
      const rows = [...rangeOf(state().readings.get(deviceId), ms(from), Infinity)];
      return rows.slice(-limit);
    },

    async readingsPage(from, to, offset, limit) {
      const all: NwReadingRow[] = [];
      const f = ms(from);
      const t = ms(to);
      for (const series of state().readings.values()) all.push(...rangeOf(series, f, t));
      all.sort(
        (a, b) => a.ts.localeCompare(b.ts) || a.device_id.localeCompare(b.device_id)
      );
      return all.slice(offset, offset + limit);
    },

    async hitsBetween(from, to, z) {
      const out: NwHit[] = [];
      const f = ms(from);
      const t = ms(to) + 1;
      for (const [deviceId, series] of state().readings) {
        for (const r of rangeOf(series, f, t)) {
          if ((r.z_motion ?? 0) >= z) {
            out.push({ device_id: deviceId, ts: r.ts });
          }
        }
      }
      return out;
    },

    async deviceStats(deviceId, from, to) {
      const rows = [...rangeOf(state().readings.get(deviceId), ms(from), ms(to))];
      if (rows.length === 0) return [];
      return FEATURES.map((feature): NwDeviceStat => ({
        feature,
        ...robustStat(rows.map((r) => r[feature])),
      }));
    },

    async minuteScores(from, to) {
      const out: NwMinuteScore[] = [];
      const f = ms(from);
      const t = ms(to);
      for (const [deviceId, series] of state().readings) {
        let cur: NwMinuteScore | null = null;
        for (const r of rangeOf(series, f, t)) {
          const minute = Math.floor(ms(r.ts) / 60_000) * 60_000;
          if (!cur || cur.minute !== minute) {
            if (cur) out.push(cur);
            cur = {
              device_id: deviceId,
              minute,
              z_passive: 0,
              z_motion: 0,
              rms_peak: -Infinity,
              motion: 0,
            };
          }
          cur.z_passive = Math.max(cur.z_passive, r.z_passive ?? 0);
          cur.z_motion = Math.max(cur.z_motion, r.z_motion ?? 0);
          cur.rms_peak = Math.max(cur.rms_peak, r.rms_peak);
          cur.motion = Math.max(cur.motion, r.motion);
        }
        if (cur) out.push(cur);
      }
      return out.sort((a, b) => a.minute - b.minute);
    },

    async listEvents(q: EventQuery) {
      let list = state().events;
      if (q.deviceId) list = list.filter((e) => e.device_id === q.deviceId);
      if (q.from) {
        const f = ms(q.from);
        list = list.filter((e) => ms(e.ts) >= f);
      }
      if (q.to) {
        const t = ms(q.to);
        list = list.filter((e) => ms(e.ts) < t);
      }
      const sorted = [...list].sort((a, b) => b.ts.localeCompare(a.ts));
      return q.limit ? sorted.slice(0, q.limit) : sorted;
    },

    async insertEvent(e) {
      const row: NwEventRow = {
        id: e.id ?? crypto.randomUUID(),
        device_id: e.device_id,
        ts: iso(e.ts),
        last_ts: iso(e.last_ts),
        tier: e.tier,
        raw_tier: e.raw_tier,
        z_passive: e.z_passive ?? null,
        z_motion: e.z_motion ?? null,
        rule: e.rule ?? null,
        sensors_agreed: e.sensors_agreed ?? [],
        context: e.context ?? null,
        reason: e.reason ?? '',
        escalates: e.escalates ?? false,
        status: e.status ?? 'pending',
        simulated: e.simulated ?? false,
        created_at: e.created_at ?? nowIso(),
        resolved_at: e.resolved_at ?? null,
      };
      state().events.push(row);
      return row;
    },

    async updateEvent(id, patch) {
      const s = state();
      const i = s.events.findIndex((e) => e.id === id);
      if (i < 0) return null;
      const next: NwEventRow = {
        ...s.events[i],
        ...patch,
        id,
        ts: patch.ts ? iso(patch.ts) : s.events[i].ts,
        last_ts: patch.last_ts ? iso(patch.last_ts) : s.events[i].last_ts,
      };
      s.events[i] = next;
      return next;
    },
  };
}
