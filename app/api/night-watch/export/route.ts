import { NextResponse } from 'next/server';

import { PAGE_SIZE } from '@/lib/night-watch/constants';
import { getStore } from '@/lib/night-watch/store';

export const dynamic = 'force-dynamic';

const DAY_MS = 86_400_000;

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const text = Array.isArray(value) ? value.join(' ') : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function parseDate(value: string | null, fallback: number): number {
  if (!value) return fallback;
  const t = Date.parse(value);
  return Number.isNaN(t) ? fallback : t;
}

/**
 * CSV export. `?kind=readings|events` (default readings), `?from=` and `?to=` as ISO
 * dates (default: the last 24 hours).
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const kind = url.searchParams.get('kind') === 'events' ? 'events' : 'readings';
  const to = parseDate(url.searchParams.get('to'), Date.now());
  const from = parseDate(url.searchParams.get('from'), to - DAY_MS);
  if (from >= to)
    return NextResponse.json({ error: 'from must be before to.' }, { status: 400 });
  const fromIso = new Date(from).toISOString();
  const toIso = new Date(to).toISOString();
  const store = getStore();
  const encoder = new TextEncoder();
  const filename = `night-watch-${kind}-${fromIso.slice(0, 10)}-${toIso.slice(0, 10)}.csv`;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        if (kind === 'events') {
          const cols = [
            'id',
            'device_id',
            'ts',
            'last_ts',
            'tier',
            'raw_tier',
            'status',
            'z_passive',
            'z_motion',
            'rule',
            'sensors_agreed',
            'context',
            'reason',
            'simulated',
            'resolved_at',
          ] as const;
          controller.enqueue(encoder.encode(cols.join(',') + '\n'));
          const events = await store.listEvents({
            from: fromIso,
            to: toIso,
            limit: PAGE_SIZE,
          });
          for (const e of events) {
            controller.enqueue(
              encoder.encode(cols.map((c) => csvCell(e[c])).join(',') + '\n')
            );
          }
        } else {
          const cols = [
            'device_id',
            'ts',
            'rms_mean',
            'rms_peak',
            'band_low',
            'band_mid',
            'band_high',
            'flux',
            'motion',
            'velocity',
            'mode',
            'simulated',
            'z_passive',
            'z_motion',
          ] as const;
          controller.enqueue(encoder.encode(cols.join(',') + '\n'));
          for (let offset = 0; ; offset += PAGE_SIZE) {
            const page = await store.readingsPage(fromIso, toIso, offset, PAGE_SIZE);
            const text = page
              .map((r) => cols.map((c) => csvCell(r[c])).join(','))
              .join('\n');
            if (text) controller.enqueue(encoder.encode(text + '\n'));
            if (page.length < PAGE_SIZE) break;
          }
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
