'use client';

import { Bar, ComposedChart, Line, XAxis, YAxis } from 'recharts';

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui';
import { LIVE_CHART_MS, Z_THRESHOLD } from '@/lib/night-watch/constants';
import type { NwLivePoint } from '@/lib/types';

const config = {
  rms: { label: 'Level (dB)', color: 'var(--primary)' },
  motion: { label: 'Motion (bins)', color: 'var(--chart-2)' },
  hit: { label: 'Above background', color: 'var(--destructive)' },
} satisfies ChartConfig;

interface LiveDeviceChartProps {
  points: NwLivePoint[];
  /** Server time of the latest stream tick; the x axis is "seconds ago" from it. */
  now: number;
  sonar: boolean;
}

/** Rolling last minute of one device: level line, motion bars, red dots on hits. */
export function LiveDeviceChart({ points, now, sonar }: LiveDeviceChartProps) {
  const span = LIVE_CHART_MS / 1000;
  const data = points.map((p) => ({
    ago: Math.round((p.t - now) / 1000),
    rms: Math.round(p.rms * 10) / 10,
    motion: p.motion,
    hit: p.z >= Z_THRESHOLD ? Math.round(p.rms * 10) / 10 : null,
  }));

  if (data.length === 0) {
    return (
      <div
        className='flex h-28 items-center justify-center border text-xs
          text-muted-foreground'
      >
        No readings in the last minute
      </div>
    );
  }

  return (
    <ChartContainer config={config} className='aspect-auto h-28 w-full'>
      <ComposedChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
        <XAxis
          dataKey='ago'
          type='number'
          domain={[-span, 0]}
          ticks={[-span, -span / 2, 0]}
          tickFormatter={(v: number) => (v === 0 ? 'now' : `${v}s`)}
          tickLine={false}
          axisLine={false}
        />
        <YAxis yAxisId='db' domain={['dataMin - 3', 'dataMax + 3']} hide />
        <YAxis yAxisId='motion' orientation='right' domain={[0, 'dataMax + 4']} hide />
        <ChartTooltip
          content={
            <ChartTooltipContent
              labelFormatter={(_, p) => {
                const ago = p[0]?.payload?.ago;
                return typeof ago === 'number' ? `${Math.abs(ago)} s ago` : '';
              }}
            />
          }
        />
        {sonar && (
          <Bar
            yAxisId='motion'
            dataKey='motion'
            fill='var(--color-motion)'
            fillOpacity={0.5}
            isAnimationActive={false}
          />
        )}
        <Line
          yAxisId='db'
          dataKey='rms'
          type='monotone'
          stroke='var(--color-rms)'
          strokeWidth={1.5}
          dot={false}
          isAnimationActive={false}
        />
        <Line
          yAxisId='db'
          dataKey='hit'
          stroke='none'
          dot={{ r: 2.5, fill: 'var(--color-hit)', strokeWidth: 0 }}
          activeDot={false}
          isAnimationActive={false}
          connectNulls={false}
        />
      </ComposedChart>
    </ChartContainer>
  );
}
