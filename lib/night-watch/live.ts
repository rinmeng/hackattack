import 'server-only';

import type { NwDeviceLive, NwLivePoint } from '@/lib/types';

import { LIVE_CHART_MS, ONLINE_TIMEOUT_MS, Z_THRESHOLD } from './constants';
import { asRole, deviceNights } from './engine';
import { parseCapabilities, parseHealth } from './schema';
import type { NightWatchStore } from './store';

/** Devices with their latest reading, sorted with active ones first. */
export async function loadDevicesLive(
  store: NightWatchStore,
  nights?: Map<string, number>
): Promise<NwDeviceLive[]> {
  const devices = await store.listDevices();
  const nightMap = nights ?? (await deviceNights(store));
  const now = Date.now();
  const list = await Promise.all(
    devices.map(async (device): Promise<NwDeviceLive> => {
      const rows = await store.recentReadings(
        device.id,
        new Date(now - LIVE_CHART_MS).toISOString(),
        Math.ceil(LIVE_CHART_MS / 1000) + 5
      );
      const latest = rows[rows.length - 1] ?? (await store.latestReading(device.id));
      const recent: NwLivePoint[] = rows.map((r) => ({
        t: Date.parse(r.ts),
        rms: r.rms_peak,
        motion: r.motion,
        velocity: r.velocity,
        z: Math.max(r.z_passive ?? 0, r.z_motion ?? 0),
      }));
      const lastSeen = device.last_seen_at ? Date.parse(device.last_seen_at) : 0;
      const online = now - lastSeen <= ONLINE_TIMEOUT_MS;
      const active =
        online &&
        latest !== null &&
        Math.max(latest.z_passive ?? 0, latest.z_motion ?? 0) >= Z_THRESHOLD;
      return {
        device,
        role: asRole(device.role),
        capabilities: parseCapabilities(device.capabilities),
        health: parseHealth(device.health),
        latest,
        recent,
        online,
        active,
        nights: nightMap.get(device.id) ?? 0,
      };
    })
  );
  return list.sort(
    (a, b) =>
      Number(b.active) - Number(a.active) ||
      Number(b.online) - Number(a.online) ||
      a.device.room.localeCompare(b.device.room)
  );
}
