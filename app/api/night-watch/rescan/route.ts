import { NextResponse } from 'next/server';

import { z } from 'zod';

import { rescan } from '@/lib/night-watch/engine';
import { getStore } from '@/lib/night-watch/store';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({ deviceId: z.string().min(1).max(64).optional() });

/**
 * Restarts the background-noise scan from the dashboard, for one device or all of
 * them. The next 30 s each sensor sends become its new baseline. Like answering
 * events, this is a dashboard action on the local network with no sign-in.
 */
export async function POST(request: Request) {
  let body: unknown = {};
  try {
    const text = await request.text();
    body = text.trim() ? JSON.parse(text) : {};
  } catch {
    return NextResponse.json({ error: 'Body must be JSON or empty.' }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: 'Invalid body.' }, { status: 400 });
  try {
    const devices = await rescan(getStore(), parsed.data.deviceId);
    return NextResponse.json({ ok: true, devices });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: 'Could not start the recalibration.' },
      { status: 500 }
    );
  }
}
