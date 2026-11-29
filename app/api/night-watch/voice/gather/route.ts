import { NextResponse } from 'next/server';

import { SITE_NAME } from '@/config/site';
import { nextAgentTurn } from '@/lib/night-watch/alfred-voice';
import { VOICE_MAX_TURNS } from '@/lib/night-watch/constants';
import {
  sayGather,
  sayHangup,
  twimlResponse,
  voiceWebhookBase,
} from '@/lib/night-watch/twilio';
import { verifyTwilioSignature } from '@/lib/night-watch/twilio-signature';
import {
  deleteVoiceSession,
  getVoiceSession,
  putVoiceSession,
} from '@/lib/night-watch/voice-session';

export const dynamic = 'force-dynamic';

/** Twilio Gather callback: run one Alfred/Llama turn from the callee's speech. */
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

  const callSid = String(form?.get('CallSid') ?? '');
  const speech = String(form?.get('SpeechResult') ?? '').trim();

  const session = callSid ? getVoiceSession(callSid) : null;
  if (!session) {
    return twimlResponse(
      sayHangup(
        `Sorry, this ${SITE_NAME} check-in expired. Check your dashboard. Goodbye.`
      )
    );
  }

  const userTurns = session.turns.filter((t) => t.role === 'user').length;
  if (userTurns >= VOICE_MAX_TURNS) {
    deleteVoiceSession(callSid);
    return twimlResponse(
      sayHangup(
        'This check-in has reached its turn limit. Check your dashboard. Goodbye.'
      )
    );
  }

  const { say, done } = await nextAgentTurn(session, speech || '(no speech)');
  if (done) {
    deleteVoiceSession(callSid);
    return twimlResponse(sayHangup(say));
  }

  putVoiceSession(callSid, session);
  const base = voiceWebhookBase() ?? new URL(request.url).origin;
  const gatherUrl = `${base}/api/night-watch/voice/gather`;
  return twimlResponse(sayGather(say, gatherUrl));
}
