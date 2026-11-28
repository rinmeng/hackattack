'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { DRIFT_LOOKBACK_DAYS, LATE_WINDOW_MS } from '@/lib/night-watch/constants';
import { findDrift } from '@/lib/night-watch/baseline';
import { acceptDrift, addContext, rebuildAll } from '@/lib/night-watch/engine';
import { poisoningTest } from '@/lib/night-watch/evaluation';
import { getStore } from '@/lib/night-watch/store';
import { serverTimeZone, toIso } from '@/lib/night-watch/time';
import type { NwDriftItem, NwPoisoningResult } from '@/lib/types';

// Dashboard actions. The dashboard is a local, single-household tool with no sign-in,
// so these run through the Night Watch store (admin client in Supabase mode).

export type ActionResult<T = undefined> =
  { ok: true; data: T } | { ok: false; error: string };

const PATH = '/night-watch';

function failure(error: unknown): { ok: false; error: string } {
  console.error(error);
  return {
    ok: false,
    error: error instanceof Error ? error.message : 'Something went wrong.',
  };
}

const deviceSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80),
  room: z.string().trim().min(1).max(80),
  role: z.enum(['entrance', 'interior']),
});

export async function updateDeviceAction(
  input: z.input<typeof deviceSchema>
): Promise<ActionResult> {
  const parsed = deviceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Name and room are required.' };
  try {
    const { id, ...patch } = parsed.data;
    await getStore().updateDevice(id, patch);
    revalidatePath(PATH);
    return { ok: true, data: undefined };
  } catch (error) {
    return failure(error);
  }
}

const ruleSchema = z
  .object({
    room: z.string().trim().min(1).max(80),
    days: z.array(z.number().int().min(0).max(6)).min(1),
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(0).max(1440),
    action: z.enum(['notify', 'escalate']),
  })
  .refine((r) => r.startMinute !== r.endMinute, 'Start and end must differ.');

export async function createRuleAction(
  input: z.input<typeof ruleSchema>
): Promise<ActionResult> {
  const parsed = ruleSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid rule.' };
  }
  try {
    await getStore().insertRule({
      room: parsed.data.room,
      days: parsed.data.days,
      start_minute: parsed.data.startMinute,
      end_minute: parsed.data.endMinute,
      action: parsed.data.action,
    });
    revalidatePath(PATH);
    return { ok: true, data: undefined };
  } catch (error) {
    return failure(error);
  }
}

export async function setRuleEnabledAction(
  id: string,
  enabled: boolean
): Promise<ActionResult> {
  try {
    await getStore().updateRule(z.string().min(1).parse(id), { enabled });
    revalidatePath(PATH);
    return { ok: true, data: undefined };
  } catch (error) {
    return failure(error);
  }
}

export async function deleteRuleAction(id: string): Promise<ActionResult> {
  try {
    await getStore().deleteRule(z.string().min(1).parse(id));
    revalidatePath(PATH);
    return { ok: true, data: undefined };
  } catch (error) {
    return failure(error);
  }
}

/** "Coming home late": treats entrance-first activity in the next 6 h as arriving. */
export async function comingHomeLateAction(): Promise<ActionResult<{ ends_at: string }>> {
  try {
    const window = await addContext(
      getStore(),
      'late',
      Date.now(),
      LATE_WINDOW_MS,
      false
    );
    revalidatePath(PATH);
    return { ok: true, data: { ends_at: window.ends_at } };
  } catch (error) {
    return failure(error);
  }
}

const labelSchema = z
  .object({
    room: z.string().trim().min(1).max(80),
    startsAt: z.iso.datetime({ offset: true }),
    endsAt: z.iso.datetime({ offset: true }),
    note: z.string().trim().max(200).optional(),
  })
  .refine(
    (l) => Date.parse(l.endsAt) > Date.parse(l.startsAt),
    'End must be after start.'
  );

export async function addLabelAction(
  input: z.input<typeof labelSchema>
): Promise<ActionResult> {
  const parsed = labelSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid label.' };
  }
  try {
    await getStore().insertLabels([
      {
        room: parsed.data.room,
        starts_at: parsed.data.startsAt,
        ends_at: parsed.data.endsAt,
        note: parsed.data.note || null,
      },
    ]);
    revalidatePath(PATH);
    return { ok: true, data: undefined };
  } catch (error) {
    return failure(error);
  }
}

const walkSchema = z.object({
  deviceId: z.string().min(1),
  sensor: z.enum(['passive', 'sonar', 'fused']),
  distance: z.number().min(0).max(50),
  detected: z.boolean(),
});

export async function addWalkTestAction(
  input: z.input<typeof walkSchema>
): Promise<ActionResult> {
  const parsed = walkSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'Pick a device and a distance.' };
  try {
    await getStore().insertWalkTest({
      device_id: parsed.data.deviceId,
      sensor: parsed.data.sensor,
      distance_m: parsed.data.distance,
      detected: parsed.data.detected,
    });
    revalidatePath(PATH);
    return { ok: true, data: undefined };
  } catch (error) {
    return failure(error);
  }
}

export async function rebuildBaselinesAction(): Promise<ActionResult<{ slots: number }>> {
  try {
    const slots = await rebuildAll(getStore());
    revalidatePath(PATH);
    return { ok: true, data: { slots } };
  } catch (error) {
    return failure(error);
  }
}

/** Slots whose last 7 days differ from their baseline by more than the drift margin. */
export async function checkDriftAction(): Promise<ActionResult<NwDriftItem[]>> {
  try {
    const store = getStore();
    const from = toIso(Date.now() - DRIFT_LOOKBACK_DAYS * 86_400_000);
    const to = toIso(Date.now() + 60_000);
    const out: NwDriftItem[] = [];
    for (const d of await store.listDevices()) {
      const [existing, recent] = await Promise.all([
        store.getBaselines(d.id),
        store.slotStats(d.id, serverTimeZone(), from, to, true),
      ]);
      out.push(...findDrift(d.id, existing, recent));
    }
    return { ok: true, data: out };
  } catch (error) {
    return failure(error);
  }
}

export async function acceptDriftAction(
  deviceId: string,
  hourOfWeek: number
): Promise<ActionResult> {
  try {
    const how = z.number().int().min(0).max(167).parse(hourOfWeek);
    await acceptDrift(
      getStore(),
      z.string().min(1).parse(deviceId),
      how,
      DRIFT_LOOKBACK_DAYS
    );
    revalidatePath(PATH);
    return { ok: true, data: undefined };
  } catch (error) {
    return failure(error);
  }
}

/**
 * Poisoning test on a copy of a real baseline: the 03:00 rms_peak slot of the given
 * device (or a typical quiet room if it has none). Nothing is written.
 */
export async function runPoisoningTestAction(
  deviceId: string | null
): Promise<ActionResult<NwPoisoningResult & { source: string }>> {
  try {
    const store = getStore();
    const rows = deviceId ? await store.getBaselines(deviceId) : [];
    const slot = rows.find((r) => r.feature === 'rms_peak' && r.hour_of_week % 24 === 3);
    const base = slot
      ? { median: slot.median, mad: slot.mad, n: slot.n }
      : { median: -70, mad: 0.6, n: 3600 };
    return {
      ok: true,
      data: {
        ...poisoningTest(base),
        source: slot ? 'copy of the device’s 03:00 baseline' : 'a typical quiet room',
      },
    };
  } catch (error) {
    return failure(error);
  }
}
