import { NextResponse } from 'next/server';

import { checkIngestToken } from '@/lib/night-watch/auth';
import { ingest } from '@/lib/night-watch/engine';
import { ingestSchema } from '@/lib/night-watch/schema';
import { getStore } from '@/lib/night-watch/store';

export const dynamic = 'force-dynamic';

/**
 * Sensor devices POST 100 ms feature frames here (numbers only, never audio). The
 * simulator uses the same route with historical timestamps and `simulated: true`.
 */
export async function POST(request: Request) {
  const denied = checkIngestToken(request);
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Body must be JSON.' }, { status: 400 });
  }
  const parsed = ingestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid payload.', issues: parsed.error.issues.slice(0, 5) },
      { status: 400 }
    );
  }

  try {
    const result = await ingest(getStore(), parsed.data);
    return NextResponse.json({
      ok: true,
      seconds: result.seconds,
      events: result.events,
      scanUntil: result.scanUntil,
      device: result.device
        ? { name: result.device.name, room: result.device.room, role: result.device.role }
        : null,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Ingest failed.' },
      { status: 500 }
    );
  }
}
