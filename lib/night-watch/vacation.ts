import 'server-only';

import type { NwEventRow, NwVacationStatus } from '@/lib/types';

import { ALERT_FRESH_MS, VACATION_CALL_COOLDOWN_MS } from './constants';
import { isTwilioConfigured, missingTwilioEnv, placeCall } from './twilio';

interface VacationState {
  since: number | null;
  lastCall: NwVacationStatus['lastCall'];
  /** When the last motion alert call went through. Test calls don't count. */
  lastAlertAt: number | null;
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
    called: new Set(),
  };
  // A state saved before lastAlertAt existed (dev reload) gets it here.
  globalThis.__nightWatchVacation.lastAlertAt ??= null;
  return globalThis.__nightWatchVacation;
}

/** What the dashboard shows about vacation mode. */
export function vacationStatus(): NwVacationStatus {
  const s = state();
  return {
    on: s.since !== null,
    since: s.since,
    callsConfigured: isTwilioConfigured(),
    missingEnv: missingTwilioEnv(),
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

async function call(message: string): Promise<NwVacationStatus['lastCall']> {
  const s = state();
  try {
    await placeCall(message);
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
export function testCall(): Promise<NwVacationStatus['lastCall']> {
  return call(
    'This is a test call from Night Watch. Vacation mode calls will sound like this.'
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
  const result = await call(
    `Night Watch alert. Vacation mode is on and a sensor in the ${room} detected motion. Nobody is expected home. Check your dashboard now.`
  );
  if (result?.ok) s.lastAlertAt = result.at;
}
