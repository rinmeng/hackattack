import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';

import type { VoiceSession } from './alfred-voice';

/**
 * Signed voice session in the Gather action URL so any server instance can continue
 * the call (Vercel multi-instance). shortcut: last 8 turns only — enough for this short alert call.
 */

const MAX_TURNS = 8;

function secret(): string {
  return (
    process.env.TWILIO_AUTH_TOKEN?.trim() ||
    process.env.HF_TOKEN?.trim() ||
    process.env.NIGHT_WATCH_INGEST_TOKEN?.trim() ||
    ''
  );
}

function b64url(buf: Buffer): string {
  return buf.toString('base64url');
}

function sign(payload: string): string {
  const key = secret();
  if (!key) throw new Error('No secret available to sign voice sessions');
  return b64url(createHmac('sha256', key).update(payload).digest());
}

export function encodeVoiceSession(session: VoiceSession): string {
  const trimmed: VoiceSession = {
    ...session,
    turns: session.turns.slice(-MAX_TURNS),
  };
  const payload = b64url(Buffer.from(JSON.stringify(trimmed), 'utf8'));
  return `${payload}.${sign(payload)}`;
}

export function decodeVoiceSession(token: string | null): VoiceSession | null {
  if (!token || !secret()) return null;
  const i = token.lastIndexOf('.');
  if (i <= 0) return null;
  const payload = token.slice(0, i);
  const sig = token.slice(i + 1);
  const expected = sign(payload);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const raw = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as VoiceSession;
    if (!raw?.room || !raw?.phase || !Array.isArray(raw.turns)) return null;
    return raw;
  } catch {
    return null;
  }
}
