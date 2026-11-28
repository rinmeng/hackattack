'use client';

import { useState, useTransition } from 'react';

import { Moon, Plus, Save, Trash2 } from 'lucide-react';

import { EmptyState } from '@/components/EmptyState';
import { Text } from '@/components/Text';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldLabel,
  Input,
  NativeSelect,
  NativeSelectOption,
  Switch,
} from '@/components/ui';
import { useNightWatchStream } from '@/hooks/use-night-watch-stream';
import { useToast } from '@/hooks/use-toast';
import {
  comingHomeLateAction,
  createRuleAction,
  deleteRuleAction,
  setRuleEnabledAction,
  updateDeviceAction,
} from '@/app/night-watch/actions';
import { INGEST_TOKEN_HEADER } from '@/lib/night-watch/constants';
import { fmtTime } from '@/lib/night-watch/format';
import { describeRule } from '@/lib/night-watch/fusion';
import { DAY_LABELS } from '@/lib/night-watch/time';
import type { NwContextRow, NwDeviceLive, NwRuleRow } from '@/lib/types';

function DeviceRow({ live }: { live: NwDeviceLive }) {
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [name, setName] = useState(live.device.name);
  const [room, setRoom] = useState(live.device.room);
  const [role, setRole] = useState(live.role);
  const id = live.device.id;

  return (
    <div className='grid gap-3 border p-3 sm:grid-cols-[1fr_1fr_10rem_auto] sm:items-end'>
      <Field>
        <FieldLabel htmlFor={`dv-name-${id}`}>Name</FieldLabel>
        <Input
          id={`dv-name-${id}`}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`dv-room-${id}`}>Room</FieldLabel>
        <Input
          id={`dv-room-${id}`}
          value={room}
          onChange={(e) => setRoom(e.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`dv-role-${id}`}>Role</FieldLabel>
        <NativeSelect
          id={`dv-role-${id}`}
          className='w-full'
          value={role}
          onChange={(e) =>
            setRole(e.target.value === 'entrance' ? 'entrance' : 'interior')
          }
        >
          <NativeSelectOption value='interior'>Interior</NativeSelectOption>
          <NativeSelectOption value='entrance'>Entrance</NativeSelectOption>
        </NativeSelect>
      </Field>
      <Button
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await updateDeviceAction({ id, name, room, role });
            if (r.ok) toast.success('Device saved.');
            else toast.error(r.error);
          })
        }
      >
        <Save /> Save
      </Button>
    </div>
  );
}

function minutesFromTime(value: string): number {
  const [h, m] = value.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function RuleForm({ rooms }: { rooms: string[] }) {
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [room, setRoom] = useState(rooms[0] ?? '');
  const [from, setFrom] = useState('23:00');
  const [to, setTo] = useState('06:00');
  const [action, setAction] = useState<'notify' | 'escalate'>('notify');
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);

  const toggleDay = (d: number) =>
    setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort()));

  return (
    <div className='flex flex-col gap-3'>
      <div className='grid gap-3 sm:grid-cols-4 sm:items-end'>
        <Field>
          <FieldLabel htmlFor='rl-room'>Room</FieldLabel>
          <NativeSelect
            id='rl-room'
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
          <FieldLabel htmlFor='rl-from'>From</FieldLabel>
          <Input
            id='rl-from'
            type='time'
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor='rl-to'>To</FieldLabel>
          <Input
            id='rl-to'
            type='time'
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor='rl-action'>Action</FieldLabel>
          <NativeSelect
            id='rl-action'
            className='w-full'
            value={action}
            onChange={(e) =>
              setAction(e.target.value === 'escalate' ? 'escalate' : 'notify')
            }
          >
            <NativeSelectOption value='notify'>Notify</NativeSelectOption>
            <NativeSelectOption value='escalate'>Escalate</NativeSelectOption>
          </NativeSelect>
        </Field>
      </div>
      <div className='flex flex-wrap gap-2'>
        {DAY_LABELS.map((label, d) => (
          <Button
            key={label}
            size='sm'
            variant={days.includes(d) ? 'default' : 'outline'}
            onClick={() => toggleDay(d)}
            aria-pressed={days.includes(d)}
          >
            {label}
          </Button>
        ))}
      </div>
      <Button
        className='w-fit'
        disabled={pending || !room}
        onClick={() =>
          start(async () => {
            const r = await createRuleAction({
              room,
              days,
              startMinute: minutesFromTime(from),
              endMinute: minutesFromTime(to),
              action,
            });
            if (r.ok)
              toast.success('Rule added. It always applies, whatever was learned.');
            else toast.error(r.error);
          })
        }
      >
        <Plus /> Add hard rule
      </Button>
    </div>
  );
}

function RuleList({ rules }: { rules: NwRuleRow[] }) {
  const { toast } = useToast();
  const [pending, start] = useTransition();
  if (rules.length === 0) {
    return (
      <Text variant='muted' size='sm'>
        No hard rules yet.
      </Text>
    );
  }
  return (
    <ul className='flex flex-col gap-2'>
      {rules.map((r) => (
        <li
          key={r.id}
          className='flex flex-wrap items-center justify-between gap-3 border p-2'
        >
          <Text size='sm'>
            {describeRule(r)} ·{' '}
            {r.days.length === 7
              ? 'every day'
              : r.days.map((d) => DAY_LABELS[d]).join(', ')}
          </Text>
          <div className='flex items-center gap-3'>
            <Switch
              checked={r.enabled}
              disabled={pending}
              aria-label='Rule enabled'
              onCheckedChange={(enabled) =>
                start(async () => {
                  const res = await setRuleEnabledAction(r.id, enabled);
                  if (!res.ok) toast.error(res.error);
                })
              }
            />
            <Button
              size='icon-sm'
              variant='ghost'
              aria-label='Delete rule'
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await deleteRuleAction(r.id);
                  if (!res.ok) toast.error(res.error);
                })
              }
            >
              <Trash2 />
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function ArrivalCard({
  arrivalUrl,
  contexts,
}: {
  arrivalUrl: string;
  contexts: NwContextRow[];
}) {
  const { toast } = useToast();
  const { serverTime: now } = useNightWatchStream();
  const [pending, start] = useTransition();
  const active = contexts.filter(
    (c) => Date.parse(c.starts_at) <= now && Date.parse(c.ends_at) >= now
  );
  const curl = `curl -X POST ${arrivalUrl} -H '${INGEST_TOKEN_HEADER}: <token>' -H 'content-type: application/json' -d '{}'`;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Arrivals</CardTitle>
        <CardDescription>
          An arrival window lasts 15 minutes. Activity that starts at the entrance in that
          window is downgraded one tier.
        </CardDescription>
      </CardHeader>
      <CardContent className='flex flex-col gap-4'>
        <div className='flex flex-wrap items-center gap-3'>
          <Button
            variant='outline'
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await comingHomeLateAction();
                if (r.ok)
                  toast.success(`Late-arrival window until ${fmtTime(r.data.ends_at)}.`);
                else toast.error(r.error);
              })
            }
          >
            <Moon /> Coming home late
          </Button>
          {active.map((c) => (
            <Badge key={c.id} variant='secondary'>
              {c.kind === 'late' ? 'Coming home late' : 'Arriving'} until{' '}
              {fmtTime(c.ends_at)}
            </Badge>
          ))}
        </div>
        <div className='flex flex-col gap-2'>
          <Text variant='hd-xs'>iOS Shortcuts: “When I arrive home”</Text>
          <ol className='list-decimal space-y-1 pl-5 text-sm'>
            <li>
              Shortcuts → Automation → New → Arrive → choose Home → Run Immediately.
            </li>
            <li>Add the action “Get Contents of URL”.</li>
            <li>
              URL: <code className='bg-muted px-1 font-mono text-xs'>{arrivalUrl}</code>
            </li>
            <li>Method: POST. Request Body: JSON (leave it empty).</li>
            <li>
              Headers: add{' '}
              <code className='bg-muted px-1 font-mono text-xs'>
                {INGEST_TOKEN_HEADER}
              </code>{' '}
              with your NIGHT_WATCH_INGEST_TOKEN.
            </li>
            <li>
              The phone must reach this address on your Wi-Fi and trust its HTTPS
              certificate (see docs/planning/night-watch/runbook.md).
            </li>
          </ol>
          <Text variant='muted' size='xs'>
            The same request from a terminal:
          </Text>
          <pre className='overflow-x-auto bg-muted p-2 font-mono text-xs'>{curl}</pre>
        </div>
      </CardContent>
    </Card>
  );
}

export function DevicesTab({
  rules,
  contexts,
  arrivalUrl,
}: {
  rules: NwRuleRow[];
  contexts: NwContextRow[];
  arrivalUrl: string;
}) {
  const { devices } = useNightWatchStream();
  const rooms = [...new Set(devices.map((d) => d.device.room))];

  return (
    <div className='flex flex-col gap-6'>
      <Card>
        <CardHeader>
          <CardTitle>Devices</CardTitle>
          <CardDescription>
            Rooms and roles set here win over what the sensor page sends.
          </CardDescription>
        </CardHeader>
        <CardContent className='flex flex-col gap-3'>
          {devices.length === 0 ? (
            <EmptyState title='No devices yet' />
          ) : (
            devices.map((d) => <DeviceRow key={d.device.id} live={d} />)
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Hard rules</CardTitle>
          <CardDescription>
            Any activity in the room during the window raises at least this tier. Learning
            can add suspicion but never suppress a rule.
          </CardDescription>
        </CardHeader>
        <CardContent className='flex flex-col gap-4'>
          {rooms.length > 0 && <RuleForm rooms={rooms} />}
          <RuleList rules={rules} />
        </CardContent>
      </Card>

      <ArrivalCard arrivalUrl={arrivalUrl} contexts={contexts} />
    </div>
  );
}
