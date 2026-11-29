import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Validates X-Twilio-Signature for a webhook request.
 * https://www.twilio.com/docs/usage/security#validating-requests
 */
export function verifyTwilioSignature(request: Request, params: URLSearchParams): boolean {
  const token = process.env.TWILIO_AUTH_TOKEN;
  const signature = request.headers.get('x-twilio-signature');
  if (!token || !signature) return false;

  const url = new URL(request.url);
  // Prefer the public site URL Twilio was given, so reverse proxies don't break the hash.
  const base = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
  const fullUrl = base
    ? `${base}${url.pathname}${url.search}`
    : url.toString();

  const sorted = [...params.entries()].sort(([a], [b]) => a.localeCompare(b));
  let data = fullUrl;
  for (const [key, value] of sorted) data += key + value;

  const expected = createHmac('sha1', token).update(data, 'utf8').digest('base64');
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
