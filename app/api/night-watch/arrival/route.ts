import { NextResponse } from 'next/server';

import { checkIngestToken } from '@/lib/night-watch/auth';
import { ARRIVAL_WINDOW_MS, LATE_WINDOW_MS } from '@/lib/night-watch/constants';
import { addContext } from '@/lib/night-watch/engine';
import { arrivalSchema } from '@/lib/night-watch/schema';
import { getStore } from '@/lib/night-watch/store';

export const dynamic = 'force-dynamic';

/**
 * Marks the next 15 minutes as "resident arriving". Built for an iOS Shortcuts
 * "When I arrive home" automation: POST with the x-night-watch-token header and an
 * empty JSON body. The simulator may pass `at` and `simulated` to backfill.
 */
export async function POST(request: Request) {
  const denied = checkIngestToken(request);
  if (denied) return denied;

  let body: unknown = {};
  try {
    const text = await request.text();
    body = text.trim() ? JSON.parse(text) : {};
  } catch {
    return NextResponse.json({ error: 'Body must be JSON or empty.' }, { status: 400 });
  }
  const parsed = arrivalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body.' }, { status: 400 });
  }

  const kind = parsed.data.kind ?? 'arrival';
  const start = parsed.data.at ? Date.parse(parsed.data.at) : Date.now();
  try {
    const window = await addContext(
      getStore(),
      kind,
      start,
      kind === 'late' ? LATE_WINDOW_MS : ARRIVAL_WINDOW_MS,
      parsed.data.simulated ?? false
    );
    return NextResponse.json({ ok: true, kind, ...window });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Could not save the arrival.' }, { status: 500 });
  }
}
