import { NextResponse } from 'next/server';

import { rebuildAll, rebuildBaselines } from '@/lib/night-watch/engine';
import { rebuildSchema } from '@/lib/night-watch/schema';
import { getStore } from '@/lib/night-watch/store';

export const dynamic = 'force-dynamic';

/**
 * Rebuilds baselines from history (all devices, or `deviceId`). Only confirmed-normal
 * seconds are used; drifted slots wait for an explicit accept on the dashboard.
 */
export async function POST(request: Request) {
  let body: unknown = {};
  try {
    const text = await request.text();
    body = text.trim() ? JSON.parse(text) : {};
  } catch {
    return NextResponse.json({ error: 'Body must be JSON or empty.' }, { status: 400 });
  }
  const parsed = rebuildSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: 'Invalid body.' }, { status: 400 });

  try {
    const store = getStore();
    const slots = parsed.data.deviceId
      ? (await rebuildBaselines(store, parsed.data.deviceId)).length
      : await rebuildAll(store);
    return NextResponse.json({ ok: true, slots });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Rebuild failed.' }, { status: 500 });
  }
}
