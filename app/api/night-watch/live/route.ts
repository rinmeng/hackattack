import { NextResponse } from 'next/server';

import { checkIngestToken } from '@/lib/night-watch/auth';
import { markGone, publishLive, subscribeLive } from '@/lib/night-watch/relay';
import { liveSchema } from '@/lib/night-watch/schema';
import type { NwLiveMessage } from '@/lib/types';

export const dynamic = 'force-dynamic';

/** Keeps idle connections open through proxies and sleep. */
const HEARTBEAT_MS = 15_000;

/**
 * Sensors POST their latest 100 ms frames here a few times a second. They're relayed
 * to open dashboards straight away and never stored (storage goes through ingest).
 */
export async function POST(request: Request) {
  const denied = checkIngestToken(request);
  if (denied) return denied;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Body must be JSON.' }, { status: 400 });
  }
  const parsed = liveSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: 'Invalid frames.' }, { status: 400 });
  const { bye, ...message } = parsed.data;
  if (bye) {
    markGone(message.deviceId);
  } else {
    publishLive(message);
  }
  return NextResponse.json({ ok: true });
}

/** Server-Sent Events: every live frame batch from every sensor, as it arrives. */
export async function GET(request: Request) {
  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const cleanup = () => {
    unsubscribe?.();
    unsubscribe = null;
    if (heartbeat) clearInterval(heartbeat);
    heartbeat = null;
  };

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (text: string) => {
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          cleanup();
        }
      };
      unsubscribe = subscribeLive((message: NwLiveMessage) =>
        send(`data: ${JSON.stringify(message)}\n\n`)
      );
      heartbeat = setInterval(() => send(': keep-alive\n\n'), HEARTBEAT_MS);
      request.signal.addEventListener('abort', () => {
        cleanup();
        try {
          controller.close();
        } catch {
          // Already closed.
        }
      });
    },
    cancel: cleanup,
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
