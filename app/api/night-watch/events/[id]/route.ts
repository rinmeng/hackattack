import { NextResponse } from 'next/server';

import { checkDashboardAuth } from '@/lib/night-watch/dashboard-auth';
import { eventPatchSchema } from '@/lib/night-watch/schema';
import { getStore } from '@/lib/night-watch/store';
import type { TablesUpdate } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * Answers an event from the dashboard: confirm ("this was me"), deny ("not me"), or
 * resolve (acknowledge without changing the verdict). Confirmed events are treated as
 * normal when baselines are rebuilt; denied ones never are.
 * Requires a signed-in Cursor viewer (or the local simulated viewer).
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await checkDashboardAuth(request);
  if (denied) return denied;

  const { id } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Body must be JSON.' }, { status: 400 });
  }
  const parsed = eventPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'action must be confirm, deny or resolve.' },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  const patch: TablesUpdate<'nw_events'> =
    parsed.data.action === 'confirm'
      ? { status: 'confirmed_me', resolved_at: now }
      : parsed.data.action === 'deny'
        ? { status: 'denied', resolved_at: now }
        : { resolved_at: now };

  try {
    const event = await getStore().updateEvent(id, patch);
    if (!event) return NextResponse.json({ error: 'Event not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, event });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Could not update the event.' }, { status: 500 });
  }
}
