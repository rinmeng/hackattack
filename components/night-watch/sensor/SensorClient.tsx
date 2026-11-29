'use client';

import { useEffect, useRef, useState } from 'react';

import { Info, LayoutGrid, Mic, MicOff, Radio, ShieldCheck, Waves } from 'lucide-react';

import { MainBrainView } from '@/components/night-watch/sensor/MainBrainView';
import { SensorScope } from '@/components/night-watch/sensor/SensorScope';
import { StatTile } from '@/components/night-watch/StatTile';
import { Text } from '@/components/Text';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldDescription,
  FieldLabel,
  Input,
  NativeSelect,
  NativeSelectOption,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { useToast } from '@/hooks/use-toast';
import { DURATIONS } from '@/lib/durations';
import { CALIBRATION_MS, SONAR_MIN_SNR_DB } from '@/lib/night-watch/constants';
import {
  INITIAL_SENSOR_STATE,
  SensorEngine,
  type SensorState,
} from '@/lib/night-watch/sensor/engine';
import type { NwRole } from '@/lib/types';

const STORAGE_KEY = 'night-watch:sensor';
/** Which view this browser opens on: the sensor itself, or the main brain. */
const VIEW_KEY = 'night-watch:view';

type SensorView = 'sensor' | 'main';

function loadView(): SensorView {
  try {
    return localStorage.getItem(VIEW_KEY) === 'main' ? 'main' : 'sensor';
  } catch {
    return 'sensor';
  }
}

function saveView(view: SensorView) {
  try {
    localStorage.setItem(VIEW_KEY, view);
  } catch {
    // Private mode or storage full: the choice just won't persist.
  }
}

interface SavedConfig {
  id: string;
  name: string;
  room: string;
  role: NwRole;
  token: string;
  passiveOnly: boolean;
}

function newDeviceId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function loadConfig(): SavedConfig {
  const fallback: SavedConfig = {
    id: newDeviceId(),
    name: '',
    room: '',
    role: 'interior',
    token: '',
    passiveOnly: false,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return fallback;
    const get = (k: string) => Reflect.get(parsed, k);
    const str = (k: string, d: string) =>
      typeof get(k) === 'string' ? String(get(k)) : d;
    return {
      id: str('id', fallback.id) || fallback.id,
      name: str('name', ''),
      room: str('room', ''),
      role: get('role') === 'entrance' ? 'entrance' : 'interior',
      token: str('token', ''),
      passiveOnly: get('passiveOnly') === true,
    };
  } catch {
    return fallback;
  }
}

function isConfigured(c: SavedConfig): boolean {
  return Boolean(c.name.trim() && c.room.trim() && c.token.trim());
}

function saveConfig(config: SavedConfig) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Private mode or storage full: settings just won't persist.
  }
}

const STATUS_LABEL: Record<SensorState['status'], string> = {
  idle: 'Idle',
  starting: 'Starting…',
  sweeping: 'Checking sonar (sweeping 18–20.5 kHz)…',
  calibrating: 'Calibrating: keep still for 3 s…',
  running: 'Running',
  stopped: 'Stopped',
  error: 'Error',
};

const COUNTDOWN_TOAST_ID = 'night-watch-start-countdown';

export function SensorClient() {
  const { toast } = useToast();
  // For the unmount cleanup: `toast` is a new object every render.
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);
  const [config, setConfig] = useState<SavedConfig | null>(null);
  const [state, setState] = useState<SensorState>(INITIAL_SENSOR_STATE);
  // The Device form starts collapsed once it's filled in, and collapses on Start.
  const [deviceOpen, setDeviceOpen] = useState(true);
  const [view, setView] = useState<SensorView>('sensor');
  const engineRef = useRef<SensorEngine | null>(null);

  // localStorage is only touched after mount, never during render.
  useEffect(() => {
    const loaded = loadConfig();
    saveConfig(loaded);
    // oxlint-disable-next-line react/set-state-in-effect -- syncing once from localStorage (an external system) after mount; reading it during render would break hydration
    setConfig(loaded);
    // oxlint-disable-next-line react/set-state-in-effect -- same one-off sync: collapse the form when the saved config is already complete
    setDeviceOpen(!isConfigured(loaded));
    // oxlint-disable-next-line react/set-state-in-effect -- same one-off sync: reopen on the view this browser last used
    setView(loadView());
  }, []);

  // Mirror the start countdown in a toast, so it shows wherever the page is scrolled.
  const prevCountdownRef = useRef<number | null>(null);
  useEffect(() => {
    const prev = prevCountdownRef.current;
    prevCountdownRef.current = state.countdown;
    if (state.countdown !== null) {
      toast.info(`Recording starts in ${state.countdown}…`, {
        id: COUNTDOWN_TOAST_ID,
        description: 'Step back from the device and keep still.',
        duration: Infinity,
      });
    } else if (prev !== null) {
      if (state.status === 'stopped' || state.status === 'error') {
        toast.dismiss(COUNTDOWN_TOAST_ID);
        return;
      }
      toast.success('Recording', { id: COUNTDOWN_TOAST_ID, description: undefined });
      // The toast was created with duration Infinity, so close it by hand. No
      // cleanup: `toast` is a new object each render, which would cancel this.
      setTimeout(() => toast.dismiss(COUNTDOWN_TOAST_ID), DURATIONS.TOAST_CHECK);
    }
  }, [state.countdown, state.status, toast]);

  useEffect(() => {
    return () => {
      toastRef.current.dismiss(COUNTDOWN_TOAST_ID);
      engineRef.current?.stop();
      engineRef.current = null;
    };
  }, []);

  const update = (patch: Partial<SavedConfig>) => {
    setConfig((c) => {
      if (!c) return c;
      const next = { ...c, ...patch };
      saveConfig(next);
      return next;
    });
  };

  // Keep the form in sync when the dashboard has renamed or moved this device.
  const syncFromServer = (server: NonNullable<SensorState['serverDevice']>) => {
    setConfig((c) => {
      if (!c) return c;
      const role: NwRole = server.role === 'entrance' ? 'entrance' : 'interior';
      if (c.name === server.name && c.room === server.room && c.role === role) return c;
      const next = { ...c, name: server.name, room: server.room, role };
      saveConfig(next);
      return next;
    });
  };

  const running = !['idle', 'stopped', 'error'].includes(state.status);

  const start = async () => {
    if (!config) return;
    if (!isConfigured(config)) {
      setDeviceOpen(true);
      toast.error('Fill in device name, room and ingest token first.');
      return;
    }
    setDeviceOpen(false);
    const engine = new SensorEngine((next) => {
      setState(next);
      if (next.serverDevice) syncFromServer(next.serverDevice);
    });
    engineRef.current = engine;
    await engine.start({ ...config, name: config.name.trim(), room: config.room.trim() });
  };

  const stop = () => {
    engineRef.current?.stop();
    engineRef.current = null;
  };

  const togglePassive = (passiveOnly: boolean) => {
    update({ passiveOnly });
    void engineRef.current?.setPassiveOnly(passiveOnly);
  };

  const caps = state.capabilities;
  // The server's scan end wins: it moves when a rescan is started from the dashboard.
  const scanEnd = Math.max(
    state.scanUntil ?? 0,
    state.startedAt !== null ? state.startedAt + CALIBRATION_MS : 0
  );
  const frame = state.lastFrame;

  return (
    <div className='mx-auto flex max-w-5xl flex-col gap-6 px-4 pt-24 pb-12 sm:px-6'>
      <div className='flex flex-col gap-2'>
        <Text variant='hd-lg'>Ultrasense sensor</Text>
        <Text variant='muted' size='sm'>
          Turns this device into a camera-free room sensor. Audio is analysed here and
          never recorded or sent: only the numbers shown below leave this device.
        </Text>
      </div>

      <Tabs
        value={view}
        onValueChange={(next) => {
          const v: SensorView = next === 'main' ? 'main' : 'sensor';
          setView(v);
          saveView(v);
        }}
        className='gap-6'
      >
        <TabsList>
          <TabsTrigger value='sensor'>
            <Radio /> Sensor
          </TabsTrigger>
          <TabsTrigger value='main'>
            <LayoutGrid /> Main brain
          </TabsTrigger>
        </TabsList>

        {/* Kept mounted so a main brain can keep sensing while it watches the others. */}
        <TabsContent value='sensor' keepMounted className='flex flex-col gap-6'>
          <Card>
            <Accordion
              value={config && deviceOpen ? ['device'] : []}
              onValueChange={(value) => setDeviceOpen(value.includes('device'))}
            >
              <AccordionItem value='device'>
                <CardHeader className='flex flex-row items-center gap-3'>
                  <AccordionTrigger
                    className='flex-row-reverse items-center justify-end gap-3 py-0
                      hover:no-underline **:data-[slot=accordion-trigger-icon]:ml-0!'
                  >
                    <span className='flex flex-col gap-1'>
                      <Text as='span' size='sm' className='font-medium'>
                        Device
                      </Text>
                      <Text as='span' variant='muted' size='xs'>
                        {[config?.name, config?.room].filter(Boolean).join(' · ') ||
                          'Saved on this device.'}
                      </Text>
                    </span>
                  </AccordionTrigger>
                  {running ? (
                    <Button variant='destructive' className='ml-auto' onClick={stop}>
                      <MicOff /> Stop
                    </Button>
                  ) : (
                    <Button
                      className='ml-auto'
                      onClick={() => void start()}
                      disabled={!config}
                    >
                      <Mic /> Start sensor
                    </Button>
                  )}
                </CardHeader>
                <AccordionContent className='pb-0'>
                  <CardContent className='grid gap-4 pt-4 sm:grid-cols-2'>
                    <Field>
                      <FieldLabel htmlFor='nw-name'>Device name</FieldLabel>
                      <Input
                        id='nw-name'
                        placeholder='Old MacBook Air'
                        value={config?.name ?? ''}
                        disabled={!config || running}
                        onChange={(e) => update({ name: e.target.value })}
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor='nw-room'>Room</FieldLabel>
                      <Input
                        id='nw-room'
                        placeholder='Living room'
                        value={config?.room ?? ''}
                        disabled={!config || running}
                        onChange={(e) => update({ room: e.target.value })}
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor='nw-role'>Role</FieldLabel>
                      <NativeSelect
                        id='nw-role'
                        className='w-full'
                        value={config?.role ?? 'interior'}
                        disabled={!config || running}
                        onChange={(e) =>
                          update({
                            role: e.target.value === 'entrance' ? 'entrance' : 'interior',
                          })
                        }
                      >
                        <NativeSelectOption value='interior'>
                          Interior room
                        </NativeSelectOption>
                        <NativeSelectOption value='entrance'>Entrance</NativeSelectOption>
                      </NativeSelect>
                    </Field>
                    <Field>
                      <FieldLabel htmlFor='nw-token'>Ingest token</FieldLabel>
                      <Input
                        id='nw-token'
                        type='password'
                        autoComplete='off'
                        placeholder='NIGHT_WATCH_INGEST_TOKEN'
                        value={config?.token ?? ''}
                        disabled={!config || running}
                        onChange={(e) => update({ token: e.target.value })}
                      />
                      <FieldDescription>
                        The value from the server&apos;s .env.local.
                      </FieldDescription>
                    </Field>
                    <Field orientation='horizontal' className='sm:col-span-2'>
                      <Switch
                        id='nw-pets'
                        checked={config?.passiveOnly ?? false}
                        disabled={!config}
                        onCheckedChange={togglePassive}
                      />
                      <FieldLabel htmlFor='nw-pets'>
                        Passive only (pets): no inaudible tone, so this device logs sound
                        but never alerts
                      </FieldLabel>
                    </Field>
                    <Text variant='caption' size='xs' className='sm:col-span-2'>
                      Device id: <span className='font-mono'>{config?.id ?? '…'}</span>
                    </Text>
                  </CardContent>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </Card>

          {running && (
            <SensorScope
              mode={state.mode}
              history={state.history}
              alertTimes={state.alertTimes}
              echo={state.echo}
            />
          )}

          {state.lastError && (
            <Alert variant='destructive'>
              <Info />
              <AlertTitle>Last error</AlertTitle>
              <AlertDescription>{state.lastError}</AlertDescription>
            </Alert>
          )}

          {running && state.startedAt !== null && frame && frame.t < scanEnd && (
            <Alert>
              <Waves />
              <AlertTitle>
                Scanning background noise: {Math.ceil((scanEnd - frame.t) / 1000)} s left
              </AlertTitle>
              <AlertDescription>
                Keep the room quiet and still. Anything clearly louder or busier than this
                afterwards asks &ldquo;Was this you?&rdquo; on the dashboard.
              </AlertDescription>
            </Alert>
          )}

          {caps?.reason && (
            <Alert>
              <Radio />
              <AlertTitle>Passive only</AlertTitle>
              <AlertDescription>{caps.reason}</AlertDescription>
            </Alert>
          )}

          <Card>
            <CardHeader>
              <CardTitle className='flex items-center gap-2'>
                Status
                <Badge variant={state.status === 'running' ? 'default' : 'outline'}>
                  {state.countdown !== null
                    ? `Recording starts in ${state.countdown}…`
                    : STATUS_LABEL[state.status]}
                </Badge>
              </CardTitle>
              {state.countdown !== null && (
                <div className='flex items-baseline gap-3 pt-2' aria-live='polite'>
                  <Text variant='hd-xl' className='tabular-nums'>
                    {state.countdown}
                  </Text>
                  <Text variant='muted' size='sm'>
                    Step back and keep still: recording starts after this.
                  </Text>
                </div>
              )}
            </CardHeader>
            <CardContent className='grid grid-cols-2 gap-3 md:grid-cols-4'>
              <StatTile
                label='Mode'
                value={state.mode === 'sonar' ? 'Sonar + passive' : 'Passive only'}
                hint={
                  caps?.toneHz
                    ? `Tone ${caps.toneHz} Hz, SNR ${caps.snrDb} dB`
                    : undefined
                }
              />
              <StatTile
                label='Sample rate'
                value={state.sampleRate ? `${state.sampleRate} Hz` : '—'}
                hint={
                  caps
                    ? caps.processingOff
                      ? 'Mic processing off'
                      : 'Mic processing ON'
                    : undefined
                }
              />
              <StatTile
                label='Frames sent'
                value={state.framesSent}
                hint={`${state.batchesSent} batches, ${state.buffered} buffered`}
              />
              <StatTile
                label='Screen wake lock'
                value={state.wakeLock ? 'Held' : 'Not held'}
                hint={`Dropped: ${state.droppedFrames} frames`}
              />
              <StatTile label='Level' value={frame ? `${frame.rms} dB` : '—'} />
              <StatTile
                label='Bands (low / mid / high)'
                value={frame ? `${frame.low} / ${frame.mid} / ${frame.high}` : '—'}
              />
              <StatTile label='Flux' value={frame ? frame.flux : '—'} />
              <StatTile
                label='Motion (shifted bins)'
                value={frame ? frame.motion : '—'}
                hint={state.mode === 'sonar' ? 'Doppler of the tone echo' : 'Needs sonar'}
              />
            </CardContent>
          </Card>

          {state.sweep.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Sonar sweep</CardTitle>
                <CardDescription>
                  Peak SNR per tone. A tone needs at least {SONAR_MIN_SNR_DB} dB.
                </CardDescription>
              </CardHeader>
              <CardContent className='flex flex-wrap gap-2'>
                {state.sweep.map((s) => (
                  <Badge
                    key={s.hz}
                    variant={s.snrDb >= SONAR_MIN_SNR_DB ? 'default' : 'outline'}
                  >
                    {(s.hz / 1000).toFixed(2)} kHz: {s.snrDb} dB
                  </Badge>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className='flex items-center gap-2'>
                <ShieldCheck className='size-4' /> Exactly what this device sends
              </CardTitle>
              <CardDescription>
                The body of the last POST to /api/night-watch/ingest, byte for byte.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <pre
                className='max-h-80 overflow-auto bg-muted p-3 font-mono text-xs break-all
                  whitespace-pre-wrap'
              >
                {state.lastPayload ?? 'Nothing sent yet.'}
              </pre>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Tips</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className='list-disc space-y-1 pl-5 text-sm'>
                <li>Keep the device plugged in; sonar and the screen run all night.</li>
                <li>
                  Keep a laptop lid open: MacBook microphones are hardware-disconnected
                  when it closes.
                </li>
                <li>
                  Keep this tab in the foreground. Background tabs are throttled and may
                  stop sending.
                </li>
                <li>
                  On iPhone: Settings → Display &amp; Brightness → Auto-Lock → Never.
                </li>
                <li>
                  Sonar is checked when you start: Chrome on a MacBook usually passes, and
                  some phones do too. If the tone doesn&apos;t come back, the sensor runs
                  passive only and says why.
                </li>
              </ul>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value='main' className='flex flex-col gap-6'>
          <Text variant='muted' size='sm'>
            Every sensor&apos;s live view on this screen. This device keeps sensing on the
            Sensor tab if it&apos;s running.
          </Text>
          <MainBrainView />
        </TabsContent>
      </Tabs>
    </div>
  );
}
