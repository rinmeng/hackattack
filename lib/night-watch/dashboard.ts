import 'server-only';

import type {
  NwActivityPoint,
  NwCoverage,
  NwDeviceLive,
  NwEventRow,
  NwStorageMode,
  NwVacationStatus,
} from '@/lib/types';

import { isIngestTokenConfigured } from './auth';
import { DASHBOARD_DAYS } from './constants';
import { deviceTitle } from './format';
import { loadDevicesLive } from './live';
import { getStore } from './store';
import { toIso } from './time';
import { vacationStatus } from './vacation';

export interface DashboardData {
  storage: NwStorageMode;
  tokenConfigured: boolean;
  vacation: NwVacationStatus;
  generatedAt: number;
  devices: NwDeviceLive[];
  events: NwEventRow[];
  activity: NwActivityPoint[];
  coverage: NwCoverage[];
}

const DAY = 86_400_000;
const ACTIVITY_BUCKET_MS = 15 * 60_000;

/** Everything the dashboard tabs render, loaded in one pass. */
export async function loadDashboard(): Promise<DashboardData> {
  const store = getStore();
  const now = Date.now();

  const [devices, events, scores] = await Promise.all([
    loadDevicesLive(store),
    store.listEvents({
      from: toIso(now - DASHBOARD_DAYS * DAY),
      to: toIso(now + 60_000),
      limit: 1000,
    }),
    store.minuteScores(toIso(now - DAY), toIso(now + 60_000)),
  ]);

  // Live: last 24 h, peak level per device in 15-minute buckets.
  const buckets = new Map<number, NwActivityPoint>();
  const minutesWithData = new Map<string, number>();
  for (const s of scores) {
    minutesWithData.set(s.device_id, (minutesWithData.get(s.device_id) ?? 0) + 1);
    const t = Math.floor(s.minute / ACTIVITY_BUCKET_MS) * ACTIVITY_BUCKET_MS;
    const point = buckets.get(t) ?? { t };
    point[s.device_id] = Math.max(point[s.device_id] ?? -120, Math.round(s.rms_peak));
    buckets.set(t, point);
  }

  return {
    storage: store.mode,
    tokenConfigured: isIngestTokenConfigured(),
    vacation: vacationStatus(),
    generatedAt: now,
    devices,
    events,
    activity: [...buckets.values()].sort((a, b) => a.t - b.t),
    coverage: devices.map(({ device }) => ({
      device_id: device.id,
      room: deviceTitle(device),
      coverage: Math.min(
        100,
        Math.round(((minutesWithData.get(device.id) ?? 0) / 1440) * 100)
      ),
    })),
  };
}
