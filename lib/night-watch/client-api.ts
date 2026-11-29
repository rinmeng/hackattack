import type { NwEventRow } from '@/lib/types';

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
