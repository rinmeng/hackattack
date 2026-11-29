import 'server-only';

import { SITE_NAME } from '@/config/site';

import { isAlfredVoiceConfigured, openingPrompt } from './alfred-voice';
import { isBlandVoiceConfigured, placeBlandAlertCall } from './bland-voice';

/** True when every env var a Twilio REST call needs is set. */
export function isTwilioConfigured(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM_NUMBER &&
    process.env.NIGHT_WATCH_ALERT_PHONE
  );
}

/** True when any outbound alert path can place a call (Bland or Twilio). */
export function isAlertCallConfigured(): boolean {
  return isBlandVoiceConfigured() || isTwilioConfigured();
}

/** Names of env vars still empty for the active alert-call path. */
export function missingTwilioEnv(): string[] {
  if (isBlandVoiceConfigured()) return [];
  if (process.env.BLAND_AI_API_KEY?.trim()) {
    return ['NIGHT_WATCH_ALERT_PHONE'].filter((name) => !process.env[name]);
  }
  return [
    'TWILIO_ACCOUNT_SID',
    'TWILIO_AUTH_TOKEN',
    'TWILIO_FROM_NUMBER',
    'NIGHT_WATCH_ALERT_PHONE',
  ].filter((name) => !process.env[name]);
}

/** CPU ConversationRelay WebSocket (wss://…) — Twilio STT/TTS, our LLM only. */
function voiceRelayUrl(): string | null {
  const raw =
    process.env.VOICE_RELAY_WS_URL?.trim() ||
    process.env.CONVERSATION_RELAY_WS_URL?.trim() ||
    '';
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'wss:') return null; // ConversationRelay requires wss
    return url.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

/** Optional GPU Pipecat/CSM Media Stream WebSocket. */
function voiceStreamUrl(): string | null {
  const raw =
    process.env.VOICE_WS_URL?.trim() || process.env.PIPECAT_WS_URL?.trim() || '';
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'wss:' && url.protocol !== 'ws:') return null;
    return url.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Public site origin Twilio can POST webhooks to (no trailing slash). */
export function voiceWebhookBase(): string | null {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' && url.hostname !== 'localhost') return null;
    return url.origin;
  } catch {
    return null;
  }
}

/** The real reason behind Node's generic "fetch failed" (e.g. ENOTFOUND, ECONNRESET). */
function networkCause(error: unknown): string {
  if (!(error instanceof Error)) return 'network error';
  const cause: unknown = error.cause;
  if (cause instanceof Error) {
    const code = 'code' in cause && typeof cause.code === 'string' ? cause.code : null;
    return code ? `${code} (${cause.message})` : cause.message;
  }
  return error.name === 'TimeoutError' ? 'timed out after 10 s' : error.message;
}

export type PlaceCallContext = {
  room: string;
  reason: string;
};

/**
 * Phones NIGHT_WATCH_ALERT_PHONE.
 * Order (no GPU required for 1–3):
 * Bland → ConversationRelay (voice-relay/) → HF Gather → optional GPU Media Stream → static.
 */
export async function placeCall(
  message: string,
  context?: PlaceCallContext
): Promise<string> {
  // 1) Zero-infra cloud natural voice (Alfred cloud method).
  if (context?.room && isBlandVoiceConfigured()) {
    return placeBlandAlertCall(context.room, context.reason);
  }

  const missing = missingTwilioEnv();
  if (missing.length > 0) throw new Error(`Missing ${missing.join(', ')} in .env.local`);
  if (!isTwilioConfigured()) {
    throw new Error('Twilio is not configured for this alert call path');
  }

  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const token = process.env.TWILIO_AUTH_TOKEN!;
  const base = voiceWebhookBase();
  const relayBase = voiceRelayUrl();
  const streamBase = voiceStreamUrl();
  const useRelay = Boolean(relayBase) && Boolean(context?.room);
  const useAlfred =
    !useRelay && Boolean(base) && isAlfredVoiceConfigured() && Boolean(context?.room);
  // GPU Media Stream only if nothing better is configured.
  const useGpuStream =
    !useRelay && !useAlfred && Boolean(streamBase) && Boolean(context?.room);

  const body = new URLSearchParams({
    To: process.env.NIGHT_WATCH_ALERT_PHONE!,
    From: process.env.TWILIO_FROM_NUMBER!,
  });

  if (useRelay && relayBase && context) {
    const welcome = escapeXml(openingPrompt(context.room, context.reason));
    // ElevenLabs TTS (Twilio default) + Deepgram STT — human voice, no local GPU.
    body.set(
      'Twiml',
      `<Response><Connect><ConversationRelay url="${escapeXml(relayBase)}" ` +
        `welcomeGreeting="${welcome}" welcomeGreetingInterruptible="any" ` +
        `interruptible="any" language="en-US" ` +
        `ttsProvider="ElevenLabs" transcriptionProvider="Deepgram">` +
        `<Parameter name="room" value="${escapeXml(context.room)}"/>` +
        `<Parameter name="reason" value="${escapeXml(context.reason)}"/>` +
        `</ConversationRelay></Connect></Response>`
    );
  } else if (useAlfred && base && context) {
    const url = new URL('/api/night-watch/voice', base);
    url.searchParams.set('room', context.room);
    url.searchParams.set('reason', context.reason);
    body.set('Url', url.toString());
    body.set('Method', 'POST');
  } else if (useGpuStream && streamBase && context) {
    const ws = new URL(streamBase);
    ws.searchParams.set('room', context.room);
    ws.searchParams.set('reason', context.reason);
    body.set(
      'Twiml',
      `<Response><Connect><Stream url="${escapeXml(ws.toString())}">` +
        `<Parameter name="room" value="${escapeXml(context.room)}"/>` +
        `<Parameter name="reason" value="${escapeXml(context.reason)}"/>` +
        `</Stream></Connect></Response>`
    );
  } else {
    const say = `<Say voice="Polly.Joanna-Neural">${escapeXml(message)}</Say>`;
    body.set('Twiml', `<Response>${say}<Pause length="1"/>${say}</Response>`);
  }

  const send = () =>
    fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Calls.json`,
      {
        method: 'POST',
        headers: {
          authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
          'content-type': 'application/x-www-form-urlencoded',
        },
        body,
        signal: AbortSignal.timeout(10_000),
      }
    );
  let res: Response;
  try {
    res = await send();
  } catch {
    // A network blip (Node reports only "fetch failed"): try once more. At worst a
    // request that did reach Twilio rings twice, which beats a missed alert.
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    try {
      res = await send();
    } catch (error) {
      throw new Error(`Could not reach Twilio: ${networkCause(error)}`);
    }
  }
  const json: { sid?: string; message?: string } = await res.json().catch(() => ({}));
  if (!res.ok || !json.sid) throw new Error(json.message ?? `Twilio HTTP ${res.status}`);
  return json.sid;
}

export function twimlResponse(inner: string): Response {
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><Response>${inner}</Response>`,
    {
      headers: { 'Content-Type': 'text/xml; charset=utf-8' },
    }
  );
}

/** Natural-sounding Polly neural voice for Alfred check-ins (closer to human than alice). */
const ALFRED_SAY_VOICE = 'Polly.Joanna-Neural';

export function sayGather(say: string, gatherUrl: string): string {
  // No "I'm listening" filler — Alfred waits silently after the question, like a real call.
  return (
    `<Say voice="${ALFRED_SAY_VOICE}">${escapeXml(say)}</Say>` +
    `<Gather input="speech" action="${escapeXml(gatherUrl)}" method="POST" timeout="6" speechTimeout="auto"></Gather>` +
    `<Say voice="${ALFRED_SAY_VOICE}">I didn't catch that — I'll let you go. Check the ${SITE_NAME} dashboard if you need to. Take care.</Say>` +
    `<Hangup/>`
  );
}

export function sayHangup(say: string): string {
  return `<Say voice="${ALFRED_SAY_VOICE}">${escapeXml(say)}</Say><Hangup/>`;
}
