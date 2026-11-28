import { STREAM_EVENTS_WINDOW_MS, STREAM_TICK_MS } from '@/lib/night-watch/constants';
import { deviceNights } from '@/lib/night-watch/engine';
import { loadDevicesLive } from '@/lib/night-watch/live';
import { getStore } from '@/lib/night-watch/store';
import { toIso } from '@/lib/night-watch/time';
import type { NwStreamMessage } from '@/lib/types';

export const dynamic = 'force-dynamic';

/** How often the nights count (a heavier query) is refreshed for the stream. */
const NIGHTS_REFRESH_MS = 60_000;

/** Server-Sent Events: device health, latest readings and recent events every tick. */
export async function GET(request: Request) {
  const store = getStore();
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | null = null;
  let nights: Map<string, number> | null = null;
  let nightsAt = 0;
  let busy = false;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = async () => {
        if (busy) return;
        busy = true;
        try {
          const now = Date.now();
          if (!nights || now - nightsAt > NIGHTS_REFRESH_MS) {
            nights = await deviceNights(store);
            nightsAt = now;
          }
          await store.escalateStale(toIso(now - 5 * 60_000));
          const [devices, events] = await Promise.all([
            loadDevicesLive(store, nights),
            store.listEvents({ from: toIso(now - STREAM_EVENTS_WINDOW_MS), limit: 200 }),
          ]);
          const message: NwStreamMessage = {
            serverTime: now,
            storage: store.mode,
            devices,
            events,
          };
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(message)}\n\n`));
        } catch (error) {
          const text = error instanceof Error ? error.message : 'stream error';
          controller.enqueue(
            encoder.encode(`event: problem\ndata: ${JSON.stringify(text)}\n\n`)
          );
        } finally {
          busy = false;
        }
      };
      void send();
      timer = setInterval(() => void send(), STREAM_TICK_MS);
      request.signal.addEventListener('abort', () => {
        if (timer) clearInterval(timer);
        timer = null;
        try {
          controller.close();
        } catch {
          // Already closed.
        }
      });
    },
    cancel() {
      if (timer) clearInterval(timer);
      timer = null;
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
