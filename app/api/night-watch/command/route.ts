import { NextResponse } from 'next/server';

import { z } from 'zod';

import { checkDashboardAuth } from '@/lib/night-watch/dashboard-auth';
import { queueCommand } from '@/lib/night-watch/relay';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  deviceId: z.string().min(4).max(64),
  command: z.enum(['start', 'stop']),
});

/**
 * Starts or stops an armed sensor from the main brain. The sensor page picks the
 * command up on its next check-in (about a second).
 * Requires a signed-in Cursor viewer (or the local simulated viewer).
 */
export async function POST(request: Request) {
  const denied = await checkDashboardAuth(request);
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
  const { deviceId, command } = parsed.data;
  if (!queueCommand(deviceId, command)) {
    return NextResponse.json(
      { error: 'That sensor is not armed: open its sensor page and tap Arm.' },
      { status: 409 }
    );
  }
  return NextResponse.json({ ok: true });
}
