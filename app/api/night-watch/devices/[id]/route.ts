import { NextResponse } from 'next/server';

import { z } from 'zod';

import { checkDashboardAuth } from '@/lib/night-watch/dashboard-auth';
import { getStore } from '@/lib/night-watch/store';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  // Blank clears the name, so the device goes back to the room it reports.
  displayName: z
    .string()
    .trim()
    .max(60)
    .nullable()
    .transform((v) => v || null),
});

/**
 * Renames a device from the dashboard. The name is stored apart from the name and
 * room the sensor reports, so its next batch doesn't undo it.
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
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'displayName must be up to 60 characters, or null.' },
      { status: 400 }
    );
  }
  try {
    const device = await getStore().setDisplayName(id, parsed.data.displayName);
    if (!device)
      return NextResponse.json({ error: 'Device not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, device });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Could not rename the device.' }, { status: 500 });
  }
}
