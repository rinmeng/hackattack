'use client';

import { useState } from 'react';
import Link from 'next/link';

import { Loader2, Mic, RotateCcw } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';

import { CopySensorLink } from '@/components/CopySensorLink';
import { EmptyState } from '@/components/EmptyState';
import { VelocityTrace } from '@/components/night-watch/VelocityTrace';
import { PhoneSonarIcon, PhoneSonarMark } from '@/components/PhoneSonarIcon';
import { SensorStatus } from '@/components/SensorStatus';
import { StatTile } from '@/components/night-watch/StatTile';
import { Text } from '@/components/Text';
import {
  Button,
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
import { useToast } from '@/hooks/use-toast';
import { requestRescan, sendSensorCommand } from '@/lib/night-watch/client-api';
import { CALIBRATION_MS, LIVE_CHART_MS, Z_THRESHOLD } from '@/lib/night-watch/constants';
import { deviceTitle, fmtAgo, seriesColor } from '@/lib/night-watch/format';
import type { NwActivityPoint, NwDeviceLive } from '@/lib/types';
import { getDelayClass } from '@/utils/animations';
import { format } from 'date-fns';

interface LiveTabProps {
  activity: NwActivityPoint[];
}

export function LiveTab({ activity }: LiveTabProps) {
  const { devices, serverTime, connected, events, live } = useNightWatchStream();
  const { toast } = useToast();
  const [rescanning, setRescanning] = useState<string | null>(null);

  /** Scan start (sensor start or a dashboard rescan) vs the latest second, both on the sensor's clock. */
  const scanning = (d: NwDeviceLive) => {
    const started = Math.max(
      d.health?.startedAt ?? 0,
      d.device.baseline_from ? Date.parse(d.device.baseline_from) : 0
    );
    const latest = d.latest ? Date.parse(d.latest.ts) : 0;
    return started > 0 && latest < started + CALIBRATION_MS;
  };

  const startRescan = async (deviceId?: string) => {
    setRescanning(deviceId ?? 'all');
    try {
      const count = await requestRescan(deviceId);
      toast.success(
        `Recalibrating ${count === 1 ? 'the background noise' : `${count} sensors`}: keep the room quiet for 30 s.`
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Could not start the recalibration.'
      );
    } finally {
      setRescanning(null);
    }
  };

  /** Offline sensors can't recalibrate; an armed one can be started from here instead. */
  const startSensor = async (d: NwDeviceLive) => {
    setRescanning(d.device.id);
    try {
      await sendSensorCommand(d.device.id, 'start');
      toast.success(
        `Starting ${deviceTitle(d.device)}: it counts down, then scans the room for 30 s.`
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not start the sensor.');
    } finally {
      setRescanning(null);
    }
  };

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
            noise: p.noise,
          }));
    const now = source.length > 0 ? source[source.length - 1].t : serverTime;
    return {
      sonar,
      now,
      points: source.map((f) => ({
        t: f.t,
        v: sonar ? f.velocity : f.rms,
        moving: f.motion > 0,
        noise: (f.noise ?? 0) > 0,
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
        media={<PhoneSonarMark pulsing />}
        title='Waiting for a sensor'
        description='Open the sensor page on a spare phone or laptop, or copy the link and open it there.'
        action={
          <div className='flex flex-wrap justify-center gap-2'>
            <Button
              className='btn-sonar'
              nativeButton={false}
              render={<Link href='/sensor' />}
            >
              <PhoneSonarIcon /> Open sensor page
            </Button>
            <CopySensorLink />
          </div>
        }
      />
    );
  }

  const config: ChartConfig = Object.fromEntries(
    devices.map((d, i) => [
      d.device.id,
      { label: deviceTitle(d.device), color: seriesColor(i) },
    ])
  );

  // Only running sensors that aren't already scanning can be recalibrated.
  const recalibratable = devices.filter((d) => d.online && !scanning(d));

  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <Text variant='muted' size='sm'>
          {connected
            ? 'Live. Top: the last 10 s, 10 frames a second. Bottom: the last minute; red strip = above the background scan.'
            : 'Reconnecting to the live stream…'}
        </Text>
        <Button
          size='sm'
          variant='outline'
          disabled={rescanning !== null || recalibratable.length === 0}
          onClick={() => void startRescan()}
        >
          <RotateCcw /> Recalibrate all
        </Button>
      </div>
      <div className='grid gap-4 lg:grid-cols-2'>
        {devices.map((d, i) => {
          const r = d.latest;
          const mode = d.capabilities?.sonar ? 'Sonar + passive' : 'Passive only';
          return (
            <Card
              key={d.device.id}
              className={`hover-lift fade-in-from-bottom ${getDelayClass(i)}
              ${d.active ? 'border-destructive' : ''}`}
            >
              <CardHeader>
                <CardTitle className='flex items-center justify-between gap-2'>
                  <span className='flex items-center gap-2'>
                    <PhoneSonarIcon className='size-4' />
                    {deviceTitle(d.device)}
                  </span>
                  <span className='flex items-center gap-2'>
                    {!d.online ? (
                      <Button
                        size='xs'
                        variant='outline'
                        disabled={rescanning !== null || !d.armed}
                        title={
                          d.armed
                            ? undefined
                            : 'Open its sensor page and tap Arm so it can be started from here.'
                        }
                        onClick={() => void startSensor(d)}
                      >
                        <Mic /> Start
                      </Button>
                    ) : scanning(d) ? (
                      <Button size='xs' variant='outline' disabled>
                        <Loader2 className='animate-spin' /> Recalibrating…
                      </Button>
                    ) : (
                      <Button
                        size='xs'
                        variant='outline'
                        disabled={rescanning !== null}
                        onClick={() => void startRescan(d.device.id)}
                      >
                        <RotateCcw /> Recalibrate
                      </Button>
                    )}
                    {!connected ? (
                      // This dashboard lost the server, so the device's state is unknown.
                      <SensorStatus kind='offline' label='No signal' />
                    ) : d.online ? (
                      scanning(d) ? (
                        <SensorStatus kind='busy' label='Learning the room…' />
                      ) : d.active ? (
                        <SensorStatus
                          kind='motion'
                          label='Motion detected!'
                          detail={d.latest ? fmtAgo(d.latest.ts, serverTime) : undefined}
                        />
                      ) : (
                        <SensorStatus kind='listening' label='Listening' />
                      )
                    ) : (
                      <SensorStatus
                        kind='offline'
                        label={d.armed ? 'Armed, not running' : 'Disconnected'}
                      />
                    )}
                  </span>
                </CardTitle>
                <CardDescription>
                  {d.device.name} · {d.role} ·{' '}
                  {r?.mode === 'sonar' ? 'Sonar + passive' : mode}
                </CardDescription>
              </CardHeader>
              <CardContent className='grid grid-cols-2 gap-2'>
                <div className='col-span-2'>
                  {(() => {
                    const trace = traceFor(d);
                    return (
                      <VelocityTrace
                        variant='scope'
                        kind={trace.sonar ? 'velocity' : 'level'}
                        now={trace.now}
                        paused={!d.online}
                        points={trace.points}
                        markers={trace.markers}
                      />
                    );
                  })()}
                </div>
                <div className='col-span-2'>
                  <VelocityTrace
                    variant='scope'
                    kind='level'
                    windowMs={LIVE_CHART_MS}
                    // Stored seconds arrive once a second, so run 1.5 s behind them.
                    delayMs={1_500}
                    strip={{ label: 'above scan', tone: 'alert' }}
                    paused={!d.online}
                    className='h-36 w-full'
                    now={d.recent.length ? d.recent[d.recent.length - 1].t : serverTime}
                    points={d.recent.map((p) => ({
                      t: p.t,
                      v: p.rms,
                      moving: p.z >= Z_THRESHOLD,
                      noise: p.noise > 0,
                    }))}
                    markers={traceFor(d).markers}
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
                    !d.online
                      ? 'Disconnected'
                      : scanning(d)
                        ? 'Scanning background noise…'
                        : 'Watching (noise scanned)'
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
                <CartesianGrid vertical={false} strokeDasharray='3 4' />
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
                <defs>
                  {devices.map((d, i) => (
                    <linearGradient
                      key={d.device.id}
                      id={`nw-fill-${i}`}
                      x1='0'
                      y1='0'
                      x2='0'
                      y2='1'
                    >
                      <stop
                        offset='0%'
                        stopColor={`var(--color-${d.device.id})`}
                        stopOpacity={0.3}
                      />
                      <stop
                        offset='100%'
                        stopColor={`var(--color-${d.device.id})`}
                        stopOpacity={0}
                      />
                    </linearGradient>
                  ))}
                </defs>
                {devices.map((d, i) => (
                  <Area
                    key={d.device.id}
                    dataKey={d.device.id}
                    type='monotone'
                    stroke={`var(--color-${d.device.id})`}
                    strokeWidth={2}
                    fill={`url(#nw-fill-${i})`}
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
