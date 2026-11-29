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

/**
 * Phones NIGHT_WATCH_ALERT_PHONE and reads `message` aloud twice. Uses Twilio's REST
 * API directly (no SDK) with inline TwiML. Returns the call SID; throws on failure.
 */
export async function placeCall(message: string): Promise<string> {
  const missing = missingTwilioEnv();
  if (missing.length > 0)
    throw new Error(`Set ${missing.join(', ')} (see .env.example).`);
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const token = process.env.TWILIO_AUTH_TOKEN!;
  const say = `<Say voice="alice">${escapeXml(message)}</Say>`;
  const body = new URLSearchParams({
    To: process.env.NIGHT_WATCH_ALERT_PHONE!,
    From: process.env.TWILIO_FROM_NUMBER!,
    Twiml: `<Response>${say}<Pause length="1"/>${say}</Response>`,
  });
  const res = await fetch(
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
  const json: { sid?: string; message?: string } = await res.json().catch(() => ({}));
  if (!res.ok || !json.sid) throw new Error(json.message ?? `Twilio HTTP ${res.status}`);
  return json.sid;
}
