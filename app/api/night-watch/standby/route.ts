import { NextResponse } from 'next/server';

import { z } from 'zod';

import { checkIngestToken } from '@/lib/night-watch/auth';
import { checkIn } from '@/lib/night-watch/relay';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({ deviceId: z.string().min(4).max(64) });

/**
 * An armed sensor page checks in here about once a second. The reply carries the
 * start or stop the main brain queued for it, if any. Nothing is stored.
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
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: 'Invalid body.' }, { status: 400 });
  return NextResponse.json({ command: checkIn(parsed.data.deviceId) });
}
