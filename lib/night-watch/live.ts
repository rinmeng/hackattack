import { deviceTitle } from './format';
import 'server-only';

import type { NwDeviceLive, NwLivePoint } from '@/lib/types';

import {
  LIVE_CHART_MS,
  LIVE_ONLINE_TIMEOUT_MS,
  ONLINE_TIMEOUT_MS,
  Z_THRESHOLD,
} from './constants';
import { isArmed, liveStatus } from './relay';
import { parseCapabilities, parseHealth } from './schema';
import type { NightWatchStore } from './store';

/** Devices with their latest reading, sorted with active ones first. */
export async function loadDevicesLive(store: NightWatchStore): Promise<NwDeviceLive[]> {
  const devices = await store.listDevices();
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
        z: r.z_motion ?? 0,
        noise: r.noise,
      }));
      const lastSeen = device.last_seen_at ? Date.parse(device.last_seen_at) : 0;
      // Live frames are the fastest signal; stored readings are the fallback.
      const { lastLive, gone } = liveStatus(device.id);
      const online =
        !gone &&
        (lastLive !== null
          ? now - lastLive <= LIVE_ONLINE_TIMEOUT_MS
          : now - lastSeen <= ONLINE_TIMEOUT_MS);
      const active = online && latest !== null && (latest.z_motion ?? 0) >= Z_THRESHOLD;
      return {
        device,
        role: device.role === 'entrance' ? 'entrance' : 'interior',
        capabilities: parseCapabilities(device.capabilities),
        health: parseHealth(device.health),
        latest,
        recent,
        online,
        active,
        armed: isArmed(device.id),
      };
    })
  );
  return list.sort(
    (a, b) =>
      Number(b.active) - Number(a.active) ||
      Number(b.online) - Number(a.online) ||
      deviceTitle(a.device).localeCompare(deviceTitle(b.device))
  );
}
