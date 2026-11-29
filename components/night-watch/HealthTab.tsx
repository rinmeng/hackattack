'use client';

import { Download } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from 'recharts';

import { DeviceName } from '@/components/night-watch/DeviceName';
import { StatTile } from '@/components/night-watch/StatTile';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  type ChartConfig,
} from '@/components/ui';
import { useNightWatchStream } from '@/hooks/use-night-watch-stream';
import { fmtAgo, fmtDuration } from '@/lib/night-watch/format';
import type { NwCoverage } from '@/lib/types';

const coverageConfig = {
  coverage: { label: 'Coverage %', color: 'var(--scope-trace)' },
} satisfies ChartConfig;

export function HealthTab({
  coverage,
  tokenConfigured,
}: {
  coverage: NwCoverage[];
  tokenConfigured: boolean;
}) {
  const { devices, storage, serverTime, connected } = useNightWatchStream();

  return (
    <div className='flex flex-col gap-6'>
      <div className='grid grid-cols-2 gap-3 md:grid-cols-4'>
        <StatTile
          label='Storage'
          value={storage === 'supabase' ? 'Supabase' : 'In-memory'}
          hint={storage === 'memory' ? 'Lost on restart' : 'Local database'}
        />
        <StatTile
          label='Ingest token'
          value={tokenConfigured ? 'Configured' : 'Missing'}
        />
        <StatTile label='Live stream' value={connected ? 'Connected' : 'Reconnecting'} />
        <StatTile
          label='Devices online'
          value={`${devices.filter((d) => d.online).length} / ${devices.length}`}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Devices</CardTitle>
          <CardDescription>
            As reported by each sensor with every batch. Tap the pencil to rename one.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Sample rate</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Dropped batches</TableHead>
                <TableHead>Uptime</TableHead>
                <TableHead>Wake lock</TableHead>
                <TableHead>Last seen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {devices.map((d) => (
                <TableRow key={d.device.id}>
                  <TableCell>
                    <DeviceName device={d.device} />
                  </TableCell>
                  <TableCell>
                    <Badge variant={d.online ? 'default' : 'destructive'}>
                      {d.online ? 'Online' : 'Disconnected'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {d.capabilities ? `${d.capabilities.sampleRate} Hz` : '—'}
                  </TableCell>
                  <TableCell>
                    {d.capabilities?.sonar
                      ? `Sonar ${d.capabilities.toneHz} Hz`
                      : 'Passive'}
                  </TableCell>
                  <TableCell>{d.health?.droppedBatches ?? '—'}</TableCell>
                  <TableCell>
                    {d.health && d.online
                      ? fmtDuration(serverTime - d.health.startedAt)
                      : '—'}
                  </TableCell>
                  <TableCell>
                    {d.health ? (d.health.wakeLock ? 'Held' : 'No') : '—'}
                  </TableCell>
                  <TableCell>{fmtAgo(d.device.last_seen_at, serverTime)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Coverage, last 24 hours</CardTitle>
          <CardDescription>Share of minutes with readings, per device.</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={coverageConfig} className='aspect-auto h-56 w-full'>
            <BarChart data={coverage} margin={{ left: 0, right: 8 }}>
              <CartesianGrid vertical={false} strokeDasharray='3 4' />
              <XAxis dataKey='room' tickLine={false} axisLine={false} />
              <YAxis
                domain={[0, 100]}
                unit='%'
                tickLine={false}
                axisLine={false}
                width={44}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar
                dataKey='coverage'
                fill='var(--color-coverage)'
                radius={6}
                maxBarSize={48}
                background={{ fill: 'var(--muted)', radius: 6 }}
              >
                <LabelList
                  dataKey='coverage'
                  position='top'
                  offset={6}
                  className='fill-muted-foreground'
                  fontSize={11}
                  formatter={(v) => `${Math.round(Number(v))}%`}
                />
              </Bar>
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Export</CardTitle>
          <CardDescription>
            CSV for the last 24 hours (add ?from=&amp;to= for more).
          </CardDescription>
        </CardHeader>
        <CardContent className='flex flex-wrap gap-3'>
          <Button
            variant='outline'
            nativeButton={false}
            render={<a href='/api/night-watch/export?kind=readings' download />}
          >
            <Download /> Readings CSV
          </Button>
          <Button
            variant='outline'
            nativeButton={false}
            render={<a href='/api/night-watch/export?kind=events' download />}
          >
            <Download /> Events CSV
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
