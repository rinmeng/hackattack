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
