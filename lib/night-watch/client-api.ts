import type {
  NwDeviceRow,
  NwEventRow,
  NwSensorCommand,
  NwVacationStatus,
} from '@/lib/types';

/** PATCH /api/night-watch/events/[id] from the browser. */
export async function answerEvent(
  id: string,
  action: 'confirm' | 'deny' | 'resolve'
): Promise<NwEventRow> {
  const res = await fetch(`/api/night-watch/events/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action }),
  });
  const json: { event?: NwEventRow; error?: string } = await res.json().catch(() => ({}));
  if (!res.ok || !json.event) throw new Error(json.error ?? `HTTP ${res.status}`);
  return json.event;
}

/** POST /api/night-watch/rescan: restart the background scan (one device, or all). */
export async function requestRescan(deviceId?: string): Promise<number> {
  const res = await fetch('/api/night-watch/rescan', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(deviceId ? { deviceId } : {}),
  });
  const json: { devices?: number; error?: string } = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
  return json.devices ?? 0;
}

/** Tells an armed sensor to start or stop; it acts on its next check-in. */
export async function sendSensorCommand(
  deviceId: string,
  command: NwSensorCommand
): Promise<void> {
  const res = await fetch('/api/night-watch/command', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ deviceId, command }),
  });
  if (res.ok) return;
  const json: { error?: string } = await res.json().catch(() => ({}));
  throw new Error(json.error ?? `HTTP ${res.status}`);
}

/** PATCH /api/night-watch/devices/[id]: rename a device, or clear it with null. */
export async function renameDevice(
  id: string,
  displayName: string | null
): Promise<NwDeviceRow> {
  const res = await fetch(`/api/night-watch/devices/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ displayName }),
  });
  const json: { device?: NwDeviceRow; error?: string } = await res
    .json()
    .catch(() => ({}));
  if (!res.ok || !json.device) throw new Error(json.error ?? `HTTP ${res.status}`);
  return json.device;
}

/** POST /api/night-watch/vacation: turn vacation mode on or off, or place a test call. */
export async function updateVacation(
  body: { on: boolean } | { test: true }
): Promise<NwVacationStatus> {
  const res = await fetch('/api/night-watch/vacation', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json: { vacation?: NwVacationStatus; error?: string } = await res
    .json()
    .catch(() => ({}));
  if (!res.ok || !json.vacation) throw new Error(json.error ?? `HTTP ${res.status}`);
  return json.vacation;
}
