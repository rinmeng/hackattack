import 'server-only';

import type { VoiceSession } from './alfred-voice';

declare global {
  // One map per server process so Twilio webhooks share call context.
  var __nightWatchVoiceSessions: Map<string, VoiceSession> | undefined;
}

function sessions(): Map<string, VoiceSession> {
  globalThis.__nightWatchVoiceSessions ??= new Map();
  return globalThis.__nightWatchVoiceSessions;
}

export function putVoiceSession(callSid: string, session: VoiceSession): void {
  sessions().set(callSid, session);
}

export function getVoiceSession(callSid: string): VoiceSession | null {
  return sessions().get(callSid) ?? null;
}

export function deleteVoiceSession(callSid: string): void {
  sessions().delete(callSid);
}
