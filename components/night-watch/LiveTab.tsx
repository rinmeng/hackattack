'use client';

import { Activity, Radio, Waves } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';

import { EmptyState } from '@/components/EmptyState';
import { LiveDeviceChart } from '@/components/night-watch/LiveDeviceChart';
import { VelocityTrace } from '@/components/night-watch/VelocityTrace';
import { StatTile } from '@/components/night-watch/StatTile';
import { Text } from '@/components/Text';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui';
import { useNightWatchStream } from '@/hooks/use-night-watch-stream';
import {
  CALIBRATION_MS,
  COLD_START_NIGHTS,
  DETECTION_MODE,
} from '@/lib/night-watch/constants';
import { fmtAgo, seriesColor } from '@/lib/night-watch/format';
import type { NwActivityPoint, NwDeviceLive } from '@/lib/types';
import { getDelayClass } from '@/utils/animations';
import { format } from 'date-fns';

interface LiveTabProps {
  activity: NwActivityPoint[];
}

export function LiveTab({ activity }: LiveTabProps) {
  const { devices, serverTime, connected, events, live } = useNightWatchStream();

  /** Live 100 ms frames when the relay has them, else the stored 1 s readings. */
  const traceFor = (d: NwDeviceLive) => {
    const sonar = d.capabilities?.sonar ?? false;
    const frames = live[d.device.id] ?? [];
    const source =
      frames.length > 0
        ? frames
        : d.recent.map((p) => ({
            t: p.t,
            rms: p.rms,
            motion: p.motion,
            velocity: p.velocity,
          }));
    const now = source.length > 0 ? source[source.length - 1].t : serverTime;
    return {
      sonar,
      now,
      liveFeed: frames.length > 0,
      points: source.map((f) => ({
        t: f.t,
        v: sonar ? f.velocity : f.rms,
        moving: f.motion > 0,
      })),
      markers: events
        .filter((e) => e.device_id === d.device.id && e.tier !== 'log')
        .map((e) => ({
          t: Date.parse(e.ts),
          // Seconds are stored by their start; shade through the end of the last one.
          until: Date.parse(e.last_ts) + 1000,
          label: e.tier === 'escalate' ? 'ESCALATE' : 'ALERT',
        })),
    };
  };

  if (devices.length === 0) {
    return (
      <EmptyState
        icon={Radio}
        title='No sensors yet'
        description='Open /night-watch/sensor on an old laptop or phone, or run the simulator.'
      />
    );
  }

  const config: ChartConfig = Object.fromEntries(
    devices.map((d, i) => [d.device.id, { label: d.device.room, color: seriesColor(i) }])
  );

  return (
    <div className='flex flex-col gap-6'>
      <Text variant='muted' size='sm'>
        {connected
          ? 'Live: updates every second. Each card shows the last minute: level line, motion bars (sonar devices), red dots above the background.'
          : 'Reconnecting to the live stream…'}
      </Text>
      <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
        {devices.map((d, i) => {
          const r = d.latest;
          const mode = d.capabilities?.sonar ? 'Sonar + passive' : 'Passive only';
          const learning = d.nights < COLD_START_NIGHTS;
          return (
            <Card
              key={d.device.id}
              className={`fade-in-from-bottom ${getDelayClass(i)}
              ${d.active ? 'border-destructive' : ''}`}
            >
              <CardHeader>
                <CardTitle className='flex items-center justify-between gap-2'>
                  <span className='flex items-center gap-2'>
                    {d.active ? (
                      <Activity className='size-4 text-destructive' />
                    ) : (
                      <Waves className='size-4' />
                    )}
                    {d.device.room}
                  </span>
                  <Badge variant={d.online ? 'default' : 'outline'}>
                    {d.online ? (d.active ? 'Active' : 'Online') : 'Offline'}
                  </Badge>
                </CardTitle>
                <CardDescription>
                  {d.device.name} · {d.role} ·{' '}
                  {r?.mode === 'sonar' ? 'Sonar + passive' : mode}
                </CardDescription>
              </CardHeader>
              <CardContent className='grid grid-cols-2 gap-2'>
                <div className='col-span-2 flex flex-col gap-1'>
                  {(() => {
                    const trace = traceFor(d);
                    return (
                      <>
                        <VelocityTrace
                          kind={trace.sonar ? 'velocity' : 'level'}
                          now={trace.now}
                          points={trace.points}
                          markers={trace.markers}
                        />
                        <Text variant='caption' size='xs'>
                          {trace.liveFeed
                            ? 'Live (10 frames a second)'
                            : 'Stored 1 s readings (start the sensor again to get the live feed)'}
                          {trace.sonar ? '' : ' · level shown: no sonar on this device'}
                        </Text>
                      </>
                    );
                  })()}
                </div>
                <div className='col-span-2'>
                  <LiveDeviceChart
                    points={d.recent}
                    now={serverTime}
                    sonar={d.capabilities?.sonar ?? false}
                  />
                </div>
                <StatTile label='Level' value={r ? `${r.rms_peak.toFixed(1)} dB` : '—'} />
                <StatTile label='Motion' value={r ? r.motion.toFixed(0) : '—'} />
                <StatTile
                  label='z (sound / motion)'
                  value={
                    r
                      ? `${(r.z_passive ?? 0).toFixed(1)} / ${(r.z_motion ?? 0).toFixed(1)}`
                      : '—'
                  }
                />
                <StatTile
                  label='Last seen'
                  value={fmtAgo(d.device.last_seen_at, serverTime)}
                />
                <StatTile
                  className='col-span-2'
                  label='Health'
                  value={
                    DETECTION_MODE === 'instant'
                      ? !d.online
                        ? 'Offline'
                        : d.health && serverTime < d.health.startedAt + CALIBRATION_MS
                          ? 'Scanning background noise…'
                          : 'Watching (noise scanned)'
                      : learning
                        ? `Learning: ${d.nights} of ${COLD_START_NIGHTS} nights`
                        : `Baseline ready (${d.nights} nights)`
                  }
                  hint={
                    d.health
                      ? `Wake lock ${d.health.wakeLock ? 'held' : 'not held'} · ${d.health.droppedBatches} dropped batches`
                      : undefined
                  }
                />
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Last 24 hours</CardTitle>
          <CardDescription>Peak level per room, 15-minute buckets (dB).</CardDescription>
        </CardHeader>
        <CardContent>
          {activity.length === 0 ? (
            <EmptyState title='No readings in the last 24 hours' />
          ) : (
            <ChartContainer config={config} className='aspect-auto h-72 w-full'>
              <AreaChart data={activity} margin={{ left: 0, right: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey='t'
                  type='number'
                  domain={['dataMin', 'dataMax']}
                  tickFormatter={(t: number) => format(t, 'HH:mm')}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  tickLine={false}
                  axisLine={false}
                  width={40}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      labelFormatter={(_, p) => {
                        const t = p[0]?.payload?.t;
                        return typeof t === 'number' ? format(t, 'EEE HH:mm') : '';
                      }}
                    />
                  }
                />
                <ChartLegend content={<ChartLegendContent />} />
                {devices.map((d) => (
                  <Area
                    key={d.device.id}
                    dataKey={d.device.id}
                    type='monotone'
                    stroke={`var(--color-${d.device.id})`}
                    fill={`var(--color-${d.device.id})`}
                    fillOpacity={0.08}
                    baseValue='dataMin'
                    connectNulls
                  />
                ))}
              </AreaChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
