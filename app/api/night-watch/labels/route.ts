import { NextResponse } from 'next/server';

import { checkIngestToken } from '@/lib/night-watch/auth';
import { labelsSchema } from '@/lib/night-watch/schema';
import { getStore } from '@/lib/night-watch/store';

export const dynamic = 'force-dynamic';

/** Adds ground-truth entry-log labels in bulk (used by the simulator). */
export async function POST(request: Request) {
  const denied = checkIngestToken(request);
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Body must be JSON.' }, { status: 400 });
  }
  const parsed = labelsSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: 'Invalid labels.' }, { status: 400 });

  try {
    await getStore().insertLabels(
      parsed.data.labels.map((l) => ({
        room: l.room,
        starts_at: l.starts_at,
        ends_at: l.ends_at,
        note: l.note ?? null,
        simulated: parsed.data.simulated ?? false,
      }))
    );
    return NextResponse.json({ ok: true, count: parsed.data.labels.length });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Could not save labels.' }, { status: 500 });
  }
}
