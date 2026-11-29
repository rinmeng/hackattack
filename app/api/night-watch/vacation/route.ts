import { NextResponse } from 'next/server';

import { z } from 'zod';

import { checkDashboardAuth } from '@/lib/night-watch/dashboard-auth';
import { setVacation, testCall, vacationStatus } from '@/lib/night-watch/vacation';

export const dynamic = 'force-dynamic';

const bodySchema = z.union([
  z.object({ on: z.boolean() }),
  z.object({ test: z.literal(true) }),
]);

export function GET() {
  return NextResponse.json({ vacation: vacationStatus() });
}

/**
 * Turns vacation mode on or off (`{ on }`), or places a test call (`{ test: true }`).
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
    return NextResponse.json(
      { error: 'Send { on } or { test: true }.' },
      { status: 400 }
    );
  if ('on' in parsed.data) {
    return NextResponse.json({ vacation: setVacation(parsed.data.on) });
  }
  const result = await testCall();
  if (!result?.ok) {
    return NextResponse.json(
      { error: result?.error ?? 'Call failed.', vacation: vacationStatus() },
      { status: 502 }
    );
  }
  return NextResponse.json({ vacation: vacationStatus() });
}
