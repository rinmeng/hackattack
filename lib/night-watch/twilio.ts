import 'server-only';

import { isAlfredVoiceConfigured } from './alfred-voice';

/** True when every env var a call needs is set. */
export function isTwilioConfigured(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM_NUMBER &&
    process.env.NIGHT_WATCH_ALERT_PHONE
  );
}

/** Names of the Twilio env vars that are still empty. */
export function missingTwilioEnv(): string[] {
  return [
    'TWILIO_ACCOUNT_SID',
    'TWILIO_AUTH_TOKEN',
    'TWILIO_FROM_NUMBER',
    'NIGHT_WATCH_ALERT_PHONE',
  ].filter((name) => !process.env[name]);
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
 * With HF_TOKEN + a public NEXT_PUBLIC_SITE_URL, uses Alfred-style LLM voice webhooks
 * (prompted when the callee picks up). Otherwise reads `message` aloud twice.
 */
export async function placeCall(
  message: string,
  context?: PlaceCallContext
): Promise<string> {
  const missing = missingTwilioEnv();
  if (missing.length > 0) throw new Error(`Missing ${missing.join(', ')} in .env.local`);
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const token = process.env.TWILIO_AUTH_TOKEN!;
  const base = voiceWebhookBase();
  const useAlfred = Boolean(base) && isAlfredVoiceConfigured() && Boolean(context?.room);

  const body = new URLSearchParams({
    To: process.env.NIGHT_WATCH_ALERT_PHONE!,
    From: process.env.TWILIO_FROM_NUMBER!,
  });

  if (useAlfred && base && context) {
    const url = new URL('/api/night-watch/voice', base);
    url.searchParams.set('room', context.room);
    url.searchParams.set('reason', context.reason);
    body.set('Url', url.toString());
    body.set('Method', 'POST');
  } else {
    const say = `<Say voice="alice">${escapeXml(message)}</Say>`;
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

export function sayGather(say: string, gatherUrl: string): string {
  return `<Say voice="alice">${escapeXml(say)}</Say><Gather input="speech" action="${escapeXml(gatherUrl)}" method="POST" timeout="4" speechTimeout="auto"><Say voice="alice">I'm listening.</Say></Gather><Say voice="alice">I did not catch a reply. Goodbye.</Say><Hangup/>`;
}

export function sayHangup(say: string): string {
  return `<Say voice="alice">${escapeXml(say)}</Say><Hangup/>`;
}
