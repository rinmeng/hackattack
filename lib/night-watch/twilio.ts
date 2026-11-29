import 'server-only';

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

/**
 * Phones NIGHT_WATCH_ALERT_PHONE and reads `message` aloud twice. Uses Twilio's REST
 * API directly (no SDK) with inline TwiML. Returns the call SID; throws on failure.
 */
export async function placeCall(message: string): Promise<string> {
  const missing = missingTwilioEnv();
  if (missing.length > 0) throw new Error(`Missing ${missing.join(', ')} in .env.local`);
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const token = process.env.TWILIO_AUTH_TOKEN!;
  const say = `<Say voice="alice">${escapeXml(message)}</Say>`;
  const body = new URLSearchParams({
    To: process.env.NIGHT_WATCH_ALERT_PHONE!,
    From: process.env.TWILIO_FROM_NUMBER!,
    Twiml: `<Response>${say}<Pause length="1"/>${say}</Response>`,
  });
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
