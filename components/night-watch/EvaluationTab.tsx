'use client';

import { useState, useTransition } from 'react';

import { FlaskConical, Plus } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts';

import { EmptyState } from '@/components/EmptyState';
import { StatTile } from '@/components/night-watch/StatTile';
import { Text } from '@/components/Text';
import {
  Badge,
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
  Field,
  FieldLabel,
  Input,
  NativeSelect,
  NativeSelectOption,
  Switch,
  type ChartConfig,
} from '@/components/ui';
import { useToast } from '@/hooks/use-toast';
import {
  addLabelAction,
  addWalkTestAction,
  runPoisoningTestAction,
} from '@/app/night-watch/actions';
import { Z_THRESHOLD } from '@/lib/night-watch/constants';
import type { NwDeviceLive, NwEvaluation, NwPoisoningResult } from '@/lib/types';

const walkConfig = {
  passive: { label: 'Passive', color: 'var(--chart-2)' },
  sonar: { label: 'Sonar', color: 'var(--primary)' },
  fused: { label: 'Fused', color: 'var(--chart-4)' },
} satisfies ChartConfig;

const rocConfig = {
  tpr: { label: 'True positive rate', color: 'var(--primary)' },
} satisfies ChartConfig;

const fusionConfig = {
  precision: { label: 'Precision', color: 'var(--chart-2)' },
  recall: { label: 'Recall', color: 'var(--primary)' },
  f1: { label: 'F1', color: 'var(--chart-4)' },
} satisfies ChartConfig;

const weeklyConfig = {
  raw: { label: 'Before context', color: 'var(--chart-2)' },
  afterContext: { label: 'After context', color: 'var(--chart-4)' },
  afterConfirmations: { label: 'After confirmations', color: 'var(--primary)' },
} satisfies ChartConfig;

const poisonConfig = {
  naive: { label: 'Naive mean baseline', color: 'var(--chart-2)' },
  safe: { label: 'Safe baseline', color: 'var(--destructive)' },
} satisfies ChartConfig;

/** datetime-local value for "n minutes ago". */
function localInput(msAgo: number): string {
  const d = new Date(Date.now() - msAgo);
  d.setSeconds(0, 0);
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60_000).toISOString().slice(0, 16);
}

function WalkTestForm({ devices }: { devices: NwDeviceLive[] }) {
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [deviceId, setDeviceId] = useState(devices[0]?.device.id ?? '');
  const [sensor, setSensor] = useState<'passive' | 'sonar' | 'fused'>('fused');
  const [distance, setDistance] = useState('2');
  const [detected, setDetected] = useState(true);

  const submit = () =>
    start(async () => {
      const r = await addWalkTestAction({
        deviceId,
        sensor,
        distance: Number(distance),
        detected,
      });
      if (r.ok) toast.success('Trial recorded.');
      else toast.error(r.error);
    });

  return (
    <div className='grid gap-3 sm:grid-cols-5 sm:items-end'>
      <Field>
        <FieldLabel htmlFor='wt-device'>Device</FieldLabel>
        <NativeSelect
          id='wt-device'
          className='w-full'
          value={deviceId}
          onChange={(e) => setDeviceId(e.target.value)}
        >
          {devices.map((d) => (
            <NativeSelectOption key={d.device.id} value={d.device.id}>
              {d.device.room}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <Field>
        <FieldLabel htmlFor='wt-sensor'>Sensor</FieldLabel>
        <NativeSelect
          id='wt-sensor'
          className='w-full'
          value={sensor}
          onChange={(e) =>
            setSensor(
              e.target.value === 'passive' || e.target.value === 'sonar'
                ? e.target.value
                : 'fused'
            )
          }
        >
          <NativeSelectOption value='passive'>Passive</NativeSelectOption>
          <NativeSelectOption value='sonar'>Sonar</NativeSelectOption>
          <NativeSelectOption value='fused'>Fused</NativeSelectOption>
        </NativeSelect>
      </Field>
      <Field>
        <FieldLabel htmlFor='wt-distance'>Distance (m)</FieldLabel>
        <Input
          id='wt-distance'
          type='number'
          min={0}
          max={50}
          step={0.5}
          value={distance}
          onChange={(e) => setDistance(e.target.value)}
        />
      </Field>
      <Field orientation='horizontal'>
        <Switch id='wt-detected' checked={detected} onCheckedChange={setDetected} />
        <FieldLabel htmlFor='wt-detected'>Detected</FieldLabel>
      </Field>
      <Button disabled={pending || !deviceId} onClick={submit}>
        <Plus /> Record trial
      </Button>
    </div>
  );
}

function LabelForm({ rooms }: { rooms: string[] }) {
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [room, setRoom] = useState(rooms[0] ?? '');
  const [from, setFrom] = useState(() => localInput(10 * 60_000));
  const [to, setTo] = useState(() => localInput(0));
  const [note, setNote] = useState('');

  const submit = () =>
    start(async () => {
      const r = await addLabelAction({
        room,
        startsAt: new Date(from).toISOString(),
        endsAt: new Date(to).toISOString(),
        note,
      });
      if (r.ok) {
        toast.success('Label added to the entry log.');
        setNote('');
      } else toast.error(r.error);
    });

  return (
    <div className='grid gap-3 sm:grid-cols-5 sm:items-end'>
      <Field>
        <FieldLabel htmlFor='lb-room'>Room</FieldLabel>
        <NativeSelect
          id='lb-room'
          className='w-full'
          value={room}
          onChange={(e) => setRoom(e.target.value)}
        >
          {rooms.map((r) => (
            <NativeSelectOption key={r} value={r}>
              {r}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <Field>
        <FieldLabel htmlFor='lb-from'>From</FieldLabel>
        <Input
          id='lb-from'
          type='datetime-local'
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor='lb-to'>To</FieldLabel>
        <Input
          id='lb-to'
          type='datetime-local'
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor='lb-note'>Note</FieldLabel>
        <Input
          id='lb-note'
          placeholder='Walked in at 2 am'
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <Button disabled={pending || !room} onClick={submit}>
        <Plus /> Add label
      </Button>
    </div>
  );
}

function PoisoningPanel({ devices }: { devices: NwDeviceLive[] }) {
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<(NwPoisoningResult & { source: string }) | null>(
    null
  );
  const storage =
    devices.find((d) => d.device.room.toLowerCase().includes('storage')) ??
    devices[0] ??
    null;

  return (
    <div className='flex flex-col gap-4'>
      <Button
        variant='outline'
        className='w-fit'
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await runPoisoningTestAction(storage?.device.id ?? null);
            if (r.ok) setResult(r.data);
            else toast.error(r.error);
          })
        }
      >
        <FlaskConical /> {pending ? 'Running…' : 'Run poisoning test'}
      </Button>
      {result && (
        <>
          <Text variant='muted' size='sm'>
            Injected 3 nights of 03:00 activity into a {result.source}
            {storage ? ` (${storage.device.room})` : ''}, then scored a 4th night with the
            same activity.
          </Text>
          <div className='grid grid-cols-2 gap-3'>
            <StatTile
              label='Naive mean baseline'
              value={result.naiveDetected ? 'Flagged' : 'Missed'}
              hint={`max z ${result.naiveMaxZ}`}
            />
            <StatTile
              label='Safe baseline'
              value={result.safeDetected ? 'Flagged' : 'Missed'}
              hint={`max z ${result.safeMaxZ}`}
            />
          </div>
          <ChartContainer config={poisonConfig} className='aspect-auto h-64 w-full'>
            <LineChart data={result.series} margin={{ left: 0, right: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey='minute'
                tickFormatter={(m: number) => `03:${String(m).padStart(2, '0')}`}
                tickLine={false}
                axisLine={false}
              />
              <YAxis scale='symlog' tickLine={false} axisLine={false} width={40} />
              <ReferenceLine
                y={result.threshold}
                strokeDasharray='4 4'
                stroke='var(--foreground)'
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Line
                dataKey='naive'
                stroke='var(--color-naive)'
                dot={false}
                strokeWidth={2}
              />
              <Line
                dataKey='safe'
                stroke='var(--color-safe)'
                dot={false}
                strokeWidth={2}
              />
            </LineChart>
          </ChartContainer>
        </>
      )}
    </div>
  );
}

export function EvaluationTab({
  evaluation,
  devices,
}: {
  evaluation: NwEvaluation;
  devices: NwDeviceLive[];
}) {
  const c = evaluation.confusion;
  const rooms = [...new Set(devices.map((d) => d.device.room))];
  const rocData = [...evaluation.roc].sort((a, b) => a.fpr - b.fpr || a.tpr - b.tpr);

  return (
    <div className='flex flex-col gap-6'>
      <Card>
        <CardHeader>
          <CardTitle>Detection vs distance</CardTitle>
          <CardDescription>
            Walk past a sensor at a measured distance and record whether it flagged you.
          </CardDescription>
        </CardHeader>
        <CardContent className='flex flex-col gap-4'>
          {devices.length > 0 && <WalkTestForm devices={devices} />}
          {evaluation.walk.length === 0 ? (
            <EmptyState
              title='No walk tests yet'
              description='Record a few trials above.'
            />
          ) : (
            <ChartContainer config={walkConfig} className='aspect-auto h-64 w-full'>
              <LineChart data={evaluation.walk} margin={{ left: 0, right: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey='distance' unit=' m' tickLine={false} axisLine={false} />
                <YAxis
                  domain={[0, 1]}
                  tickFormatter={(v: number) => `${Math.round(v * 100)}%`}
                  tickLine={false}
                  axisLine={false}
                  width={40}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                {(['passive', 'sonar', 'fused'] as const).map((k) => (
                  <Line
                    key={k}
                    dataKey={k}
                    stroke={`var(--color-${k})`}
                    strokeWidth={2}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Against the entry log</CardTitle>
          <CardDescription>
            Each device-minute is scored: labelled minutes in that room are positives.
            Only normally-empty hours can flag (busy-hour sound is only logged). z
            threshold {Z_THRESHOLD}. {evaluation.labelCount} labels,{' '}
            {evaluation.minutes.toLocaleString()} device-minutes.
          </CardDescription>
        </CardHeader>
        <CardContent className='flex flex-col gap-6'>
          <LabelForm rooms={rooms} />
          <div className='grid gap-6 lg:grid-cols-2'>
            <div className='flex flex-col gap-3'>
              <Text variant='hd-xs'>Confusion matrix</Text>
              <div className='grid grid-cols-[auto_1fr_1fr] gap-px text-sm'>
                <span />
                <span className='p-2 text-center text-muted-foreground'>Flagged</span>
                <span className='p-2 text-center text-muted-foreground'>Not flagged</span>
                <span className='p-2 text-muted-foreground'>Labelled</span>
                <span className='border p-3 text-center font-medium tabular-nums'>
                  TP {c.tp}
                </span>
                <span className='border p-3 text-center tabular-nums'>FN {c.fn}</span>
                <span className='p-2 text-muted-foreground'>Unlabelled</span>
                <span className='border p-3 text-center tabular-nums'>FP {c.fp}</span>
                <span className='border p-3 text-center tabular-nums'>
                  TN {c.tn.toLocaleString()}
                </span>
              </div>
              <div className='grid grid-cols-2 gap-3'>
                <StatTile label='Precision' value={`${Math.round(c.precision * 100)}%`} />
                <StatTile label='Recall' value={`${Math.round(c.recall * 100)}%`} />
              </div>
            </div>
            <div className='flex flex-col gap-3'>
              <Text variant='hd-xs'>ROC (sweeping the z threshold)</Text>
              <ChartContainer
                config={rocConfig}
                className='aspect-square max-h-72 w-full'
              >
                <LineChart data={rocData} margin={{ left: 0, right: 12, top: 8 }}>
                  <CartesianGrid />
                  <XAxis
                    dataKey='fpr'
                    type='number'
                    domain={[0, 'dataMax']}
                    tickFormatter={(v: number) => v.toFixed(3)}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    dataKey='tpr'
                    domain={[0, 1]}
                    tickLine={false}
                    axisLine={false}
                    width={36}
                  />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        labelFormatter={(_, p) => `z ≥ ${p[0]?.payload?.threshold ?? ''}`}
                      />
                    }
                  />
                  <Line dataKey='tpr' stroke='var(--color-tpr)' strokeWidth={2} />
                  {evaluation.operatingPoint && (
                    <ReferenceDot
                      x={evaluation.operatingPoint.fpr}
                      y={evaluation.operatingPoint.tpr}
                      r={6}
                      fill='var(--destructive)'
                      stroke='var(--background)'
                    />
                  )}
                </LineChart>
              </ChartContainer>
              <Text variant='caption' size='xs'>
                Red dot: the operating point (z ≥ {Z_THRESHOLD}).
              </Text>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className='grid gap-6 lg:grid-cols-2'>
        <Card>
          <CardHeader>
            <CardTitle>Fusion comparison</CardTitle>
            <CardDescription>Same labels, different sensors.</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={fusionConfig} className='aspect-auto h-64 w-full'>
              <BarChart data={evaluation.fusion} margin={{ left: 0, right: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey='sensor' tickLine={false} axisLine={false} />
                <YAxis domain={[0, 1]} tickLine={false} axisLine={false} width={36} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar dataKey='precision' fill='var(--color-precision)' />
                <Bar dataKey='recall' fill='var(--color-recall)' />
                <Bar dataKey='f1' fill='var(--color-f1)' />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Alerts per week</CardTitle>
            <CardDescription>
              Notify/escalate events before context, after context (arrival windows,
              entrance first) and after your confirmations.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {evaluation.weekly.length === 0 ? (
              <EmptyState title='No events yet' />
            ) : (
              <ChartContainer config={weeklyConfig} className='aspect-auto h-64 w-full'>
                <BarChart data={evaluation.weekly} margin={{ left: 0, right: 8 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey='week' tickLine={false} axisLine={false} />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    width={32}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar dataKey='raw' fill='var(--color-raw)' />
                  <Bar dataKey='afterContext' fill='var(--color-afterContext)' />
                  <Bar
                    dataKey='afterConfirmations'
                    fill='var(--color-afterConfirmations)'
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2'>
            Poisoning test <Badge variant='outline'>simulated, nothing saved</Badge>
          </CardTitle>
          <CardDescription>
            Can someone teach the system that 3 am storage-room activity is normal? A
            naive mean baseline learns it; the safe one (median/MAD, unconfirmed activity
            never learned, clipped updates) doesn&apos;t.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PoisoningPanel devices={devices} />
        </CardContent>
      </Card>
    </div>
  );
}
