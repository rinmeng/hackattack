import 'server-only';

import { timingSafeEqual } from 'node:crypto';

import { NextResponse } from 'next/server';

import { INGEST_TOKEN_HEADER } from './constants';

/** True when NIGHT_WATCH_INGEST_TOKEN is set. */
export function isIngestTokenConfigured(): boolean {
  return Boolean(process.env.NIGHT_WATCH_INGEST_TOKEN);
}

/**
 * Checks the x-night-watch-token header against NIGHT_WATCH_INGEST_TOKEN. Returns an
 * error response to send, or null when the token is valid.
 */
export function checkIngestToken(request: Request): NextResponse | null {
  const expected = process.env.NIGHT_WATCH_INGEST_TOKEN;
  if (!expected) {
    return NextResponse.json(
      { error: 'NIGHT_WATCH_INGEST_TOKEN is not set on the server (see .env.example).' },
      { status: 503 }
    );
  }
  const given = request.headers.get(INGEST_TOKEN_HEADER) ?? '';
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: 'Invalid ingest token.' }, { status: 401 });
  }
  return null;
}
