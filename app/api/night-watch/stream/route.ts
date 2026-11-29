import { STREAM_EVENTS_WINDOW_MS, STREAM_TICK_MS } from '@/lib/night-watch/constants';
import { loadDevicesLive } from '@/lib/night-watch/live';
import { getStore } from '@/lib/night-watch/store';
import { toIso } from '@/lib/night-watch/time';
import { vacationStatus } from '@/lib/night-watch/vacation';
import type { NwStreamMessage } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * Server-Sent Events, once a second: device health, each device's last minute of
 * stored readings, and recent events. (Raw 100 ms frames go through /live instead.)
 */
export async function GET(request: Request) {
  const store = getStore();
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | null = null;
  let busy = false;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = async () => {
        if (busy) return;
        busy = true;
        try {
          const now = Date.now();
          const [devices, events] = await Promise.all([
            loadDevicesLive(store),
            store.listEvents({ from: toIso(now - STREAM_EVENTS_WINDOW_MS), limit: 200 }),
          ]);
          const message: NwStreamMessage = {
            serverTime: now,
            storage: store.mode,
            vacation: vacationStatus(),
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
