import { CalendarClock } from 'lucide-react';

import { EmptyState } from '@/components/EmptyState';
import { DriftPanel } from '@/components/night-watch/DriftPanel';
import { RebuildButton } from '@/components/night-watch/RebuildButton';
import { Text } from '@/components/Text';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Progress,
} from '@/components/ui';
import { COLD_START_NIGHTS, DETECTION_MODE } from '@/lib/night-watch/constants';
import { DAY_LABELS, slotLabel } from '@/lib/night-watch/time';
import type { NwHeatmapRow } from '@/lib/types';

/** Fixed dB scale, so a 2 dB HVAC hum doesn't look like a party. */
const SCALE_MIN_DB = -75;
const SCALE_MAX_DB = -25;

function cellStyle(value: number | null): React.CSSProperties {
  if (value === null) return { background: 'transparent' };
  const share = Math.min(
    1,
    Math.max(0, (value - SCALE_MIN_DB) / (SCALE_MAX_DB - SCALE_MIN_DB))
  );
  const pct = Math.round(8 + share * 85);
  return { background: `color-mix(in oklch, var(--primary) ${pct}%, transparent)` };
}

/** Device-by-hour-of-week heatmap of baseline activity with anomalies overlaid. */
export function PatternsTab({ heatmap }: { heatmap: NwHeatmapRow[] }) {
  if (heatmap.length === 0) {
    return <EmptyState icon={CalendarClock} title='No devices yet' />;
  }
  return (
    <div className='flex flex-col gap-6'>
      <Card>
        <CardHeader>
          <CardTitle>Learning progress</CardTitle>
          <CardDescription>
            {DETECTION_MODE === 'instant'
              ? 'Instant mode is on: alerts use each sensor’s background-noise scan, not these learned patterns. Nights are still recorded so learning can be switched back on later.'
              : `Per-hour baselines start after ${COLD_START_NIGHTS} nights. Until then only device-wide levels and hard rules apply.`}
          </CardDescription>
        </CardHeader>
        <CardContent className='grid gap-4 sm:grid-cols-2'>
          {heatmap.map((row) => (
            <div key={row.device_id} className='flex flex-col gap-1'>
              <Text variant='label' size='sm'>
                {row.room}:{' '}
                {row.nights >= COLD_START_NIGHTS
                  ? `learned (${row.nights} nights)`
                  : `Learning: ${row.nights} of ${COLD_START_NIGHTS} nights`}
              </Text>
              <Progress value={Math.min(100, (row.nights / COLD_START_NIGHTS) * 100)} />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Normal activity by hour of week</CardTitle>
          <CardDescription>
            Darker = louder baseline (median peak level, −75 to −25 dB). Dashed cells are
            dead slots (normally empty). Red dots count alerts in that hour.
          </CardDescription>
        </CardHeader>
        <CardContent className='flex flex-col gap-8 overflow-x-auto'>
          {heatmap.map((row) => {
            const known = row.medians.filter((m): m is number => m !== null);
            return (
              <div key={row.device_id} className='flex min-w-[640px] flex-col gap-2'>
                <Text variant='hd-xs'>{row.room}</Text>
                {known.length === 0 ? (
                  <Text variant='muted' size='xs'>
                    No baseline yet.
                  </Text>
                ) : (
                  <div className='grid grid-cols-[2.5rem_repeat(24,minmax(0,1fr))] gap-px'>
                    <span />
                    {Array.from({ length: 24 }, (_, h) => (
                      <span
                        key={h}
                        className='text-center text-[10px] text-muted-foreground'
                      >
                        {h % 3 === 0 ? h : ''}
                      </span>
                    ))}
                    {DAY_LABELS.map((day, d) => (
                      <div key={day} className='contents'>
                        <span className='text-[10px] leading-5 text-muted-foreground'>
                          {day}
                        </span>
                        {Array.from({ length: 24 }, (_, h) => {
                          const how = d * 24 + h;
                          const v = row.medians[how];
                          const events = row.events[how];
                          return (
                            <div
                              key={how}
                              title={`${slotLabel(how)}: ${v === null ? 'no data' : `${v} dB`}${row.dead[how] ? ' (dead slot)' : ''}${events ? `, ${events} alert(s)` : ''}`}
                              className={`relative h-5
                                ${row.dead[how] ? 'border border-dashed border-muted-foreground/40' : ''}`}
                              style={cellStyle(v)}
                            >
                              {events > 0 && (
                                <span
                                  className='absolute top-1/2 left-1/2 size-2
                                    -translate-1/2 rounded-full bg-destructive'
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Routine changes</CardTitle>
          <CardDescription>
            Baselines never silently adopt a new routine. Check the last 7 days against
            them, and accept a change only if it&apos;s really your new normal.
          </CardDescription>
        </CardHeader>
        <CardContent className='flex flex-col gap-4'>
          <RebuildButton />
          <DriftPanel
            rooms={Object.fromEntries(heatmap.map((r) => [r.device_id, r.room]))}
          />
        </CardContent>
      </Card>
    </div>
  );
}
