import 'server-only';

import { SITE_NAME } from '@/config/site';
import type { NwEventRow, NwVacationStatus } from '@/lib/types';

import {
  ALERT_FRESH_MS,
  VACATION_CALL_COOLDOWN_MS,
  VACATION_TEST_CALL_COOLDOWN_MS,
} from './constants';
import { isAlertCallConfigured, missingAlertCallEnv, placeCall } from './twilio';

interface VacationState {
  since: number | null;
  lastCall: NwVacationStatus['lastCall'];
  /** When the last motion alert call went through. Test calls don't count. */
  lastAlertAt: number | null;
  /** When the last manual test call was attempted. */
  lastTestAt: number | null;
  /** Events already escalated, so each one calls at most once. */
  called: Set<string>;
}

declare global {
  // One per server process, on globalThis so route handlers and dev reloads share it.
  var __nightWatchVacation: VacationState | undefined;
}

function state(): VacationState {
  globalThis.__nightWatchVacation ??= {
    since: null,
    lastCall: null,
    lastAlertAt: null,
    lastTestAt: null,
    called: new Set(),
  };
  // A state saved before lastAlertAt existed (dev reload) gets it here.
  globalThis.__nightWatchVacation.lastAlertAt ??= null;
  globalThis.__nightWatchVacation.lastTestAt ??= null;
  return globalThis.__nightWatchVacation;
}

/** What the dashboard shows about vacation mode. */
export function vacationStatus(): NwVacationStatus {
  const s = state();
  return {
    on: s.since !== null,
    since: s.since,
    callsConfigured: isAlertCallConfigured(),
    missingEnv: missingAlertCallEnv(),
    lastCall: s.lastCall,
  };
}

/** Turns vacation mode on or off. Turning it on again keeps the original start. */
export function setVacation(on: boolean): NwVacationStatus {
  const s = state();
  if (on) s.since ??= Date.now();
  else {
    s.since = null;
    s.lastAlertAt = null;
    s.called.clear();
  }
  return vacationStatus();
}

async function call(
  message: string,
  context?: { room: string; reason: string }
): Promise<NwVacationStatus['lastCall']> {
  const s = state();
  try {
    await placeCall(message, context);
    s.lastCall = { at: Date.now(), ok: true, error: null };
  } catch (error) {
    s.lastCall = {
      at: Date.now(),
      ok: false,
      error: error instanceof Error ? error.message : 'Call failed.',
    };
  }
  return s.lastCall;
}

/** Places a test call now, whether or not vacation mode is on. */
export async function testCall(): Promise<NwVacationStatus['lastCall']> {
  const s = state();
  if (
    s.lastTestAt !== null &&
    Date.now() - s.lastTestAt < VACATION_TEST_CALL_COOLDOWN_MS
  ) {
    s.lastCall = {
      at: Date.now(),
      ok: false,
      error: `Wait ${Math.ceil(VACATION_TEST_CALL_COOLDOWN_MS / 1000)}s between test calls.`,
    };
    return s.lastCall;
  }
  s.lastTestAt = Date.now();
  return call(
    `This is a test call from ${SITE_NAME}. Vacation mode calls will sound like this.`,
    {
      room: 'test room',
      reason: 'a test alert',
    }
  );
}

/**
 * In vacation mode nobody should be home, so any new live motion phones the alert
 * number right away instead of waiting for "Was this you?". Simulated or old events
 * (simulator backfill) never call, and alert calls are spaced by
 * VACATION_CALL_COOLDOWN_MS (a test call doesn't hold the next alert back).
 * Never throws: a failed call is recorded in the status, not passed to ingest.
 */
export async function escalate(event: NwEventRow, room: string): Promise<void> {
  const s = state();
  if (s.since === null || event.simulated) return;
  const ts = Date.parse(event.ts);
  if (ts < s.since || Date.now() - ts > ALERT_FRESH_MS) return;
  if (s.called.has(event.id)) return;
  if (s.lastAlertAt !== null && Date.now() - s.lastAlertAt < VACATION_CALL_COOLDOWN_MS) {
    console.info(
      `Vacation mode: motion in ${room} not called, an alert call just went out.`
    );
    return;
  }
  s.called.add(event.id);
  const reason = event.reason?.trim() || 'motion above the background';
  const result = await call(
    `${SITE_NAME} alert. Vacation mode is on and a sensor in the ${room} detected motion. Nobody is expected home. Check your dashboard now.`,
    { room, reason }
  );
  if (result?.ok) s.lastAlertAt = result.at;
}
