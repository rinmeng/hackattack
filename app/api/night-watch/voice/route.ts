import { NextResponse } from 'next/server';

import { openingPrompt } from '@/lib/night-watch/alfred-voice';
import { sayGather, twimlResponse, voiceWebhookBase } from '@/lib/night-watch/twilio';
import { verifyTwilioSignature } from '@/lib/night-watch/twilio-signature';
import { encodeVoiceSession } from '@/lib/night-watch/voice-session-token';

export const dynamic = 'force-dynamic';

/**
 * Twilio hits this when the vacation alert call is answered.
 * Prompts the Alfred safety check-in and gathers speech (Gather + HF path).
 */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const params = new URLSearchParams();
  if (form) {
    for (const [key, value] of form.entries()) {
      if (typeof value === 'string') params.set(key, value);
    }
  }
  if (!verifyTwilioSignature(request, params)) {
    return NextResponse.json({ error: 'Invalid Twilio signature.' }, { status: 403 });
  }

  const url = new URL(request.url);
  const room = url.searchParams.get('room')?.trim() || 'the house';
  const reason = url.searchParams.get('reason')?.trim() || 'motion above the background';
  const callSid = String(form?.get('CallSid') ?? '');
  if (!callSid) {
    return NextResponse.json({ error: 'Missing CallSid.' }, { status: 400 });
  }

  const opening = openingPrompt(room, reason);
  const session = {
    room,
    reason,
    phase: 'safety' as const,
    turns: [{ role: 'agent' as const, text: opening }],
  };

  const base = voiceWebhookBase() ?? new URL(request.url).origin;
  const gatherUrl = new URL('/api/night-watch/voice/gather', base);
  gatherUrl.searchParams.set('s', encodeVoiceSession(session));
  return twimlResponse(sayGather(opening, gatherUrl.toString()));
}
