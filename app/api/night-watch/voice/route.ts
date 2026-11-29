import { NextResponse } from 'next/server';

import { openingPrompt } from '@/lib/night-watch/alfred-voice';
import { sayGather, twimlResponse, voiceWebhookBase } from '@/lib/night-watch/twilio';
import { verifyTwilioSignature } from '@/lib/night-watch/twilio-signature';
import { putVoiceSession } from '@/lib/night-watch/voice-session';

export const dynamic = 'force-dynamic';

/**
 * Twilio hits this when the vacation alert call is answered.
 * Prompts the Alfred/Llama safety check-in and gathers speech.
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
  putVoiceSession(callSid, {
    room,
    reason,
    phase: 'safety',
    turns: [{ role: 'agent', text: opening }],
  });

  const base = voiceWebhookBase() ?? new URL(request.url).origin;
  const gatherUrl = `${base}/api/night-watch/voice/gather`;
  return twimlResponse(sayGather(opening, gatherUrl));
}
