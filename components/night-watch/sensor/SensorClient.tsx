'use client';

import { useEffect, useRef, useState } from 'react';

import { Hand, Info, LayoutGrid, Mic, MicOff, Radio, Waves } from 'lucide-react';

import { MainBrainView } from '@/components/night-watch/sensor/MainBrainView';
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
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/hooks/use-toast';
import { DURATIONS } from '@/lib/durations';
import {
  CALIBRATION_MS,
  INGEST_TOKEN_HEADER,
  STANDBY_POLL_MS,
} from '@/lib/night-watch/constants';
import {
  INITIAL_SENSOR_STATE,
  SensorEngine,
  type SensorState,
} from '@/lib/night-watch/sensor/engine';
import type { NwRole, NwSensorCommand } from '@/lib/types';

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
  /**
   * One AudioContext for the page, created from a tap (Arm or Start) and kept open
   * between runs, so the main brain can start this sensor later without a new tap.
   */
  const audioRef = useRef<AudioContext | null>(null);
  // Armed: checking in with the server so the main brain can start and stop it.
  const [armed, setArmed] = useState(false);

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
      void audioRef.current?.close().catch(() => undefined);
      audioRef.current = null;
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

  /** Call from a tap: creates (or wakes) the page's AudioContext while that's allowed. */
  const unlockAudio = () => {
    if (typeof AudioContext === 'undefined') return;
    audioRef.current ??= new AudioContext();
    void audioRef.current.resume().catch(() => undefined);
  };

  const requireConfig = (c: SavedConfig | null): c is SavedConfig => {
    if (!c) return false;
    if (isConfigured(c)) return true;
    setDeviceOpen(true);
    toast.error('Fill in device name, room and ingest token first.');
    return false;
  };

  /** Tap once so the main brain can start this sensor later without anyone here. */
  const arm = async () => {
    if (!requireConfig(config)) return;
    unlockAudio();
    try {
      // Ask for the microphone now, while someone is here to allow it.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      toast.error('Allow the microphone first, then tap Arm again.');
      return;
    }
    setArmed(true);
    toast.success('Armed: the main brain can start and stop this sensor now.');
  };

  /**
   * Arms by itself on load when the browser already allows the microphone for this
   * site (set to Allow, not Ask), so the main brain can start this sensor with nobody
   * tapping. Audio may stay blocked until the first tap; the engine copes with that.
   */
  const autoArmTried = useRef(false);
  useEffect(() => {
    if (!config || autoArmTried.current || armed || !isConfigured(config)) return;
    autoArmTried.current = true;
    const tryArm = async () => {
      try {
        const status = await navigator.permissions?.query({
          name: 'microphone' as PermissionName,
        });
        // 'prompt' or 'denied' would need someone here, so leave it to the Arm button.
        if (status && status.state !== 'granted') return;
      } catch {
        // This browser can't query microphone permission: just try it below.
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
      } catch {
        return;
      }
      if (typeof AudioContext !== 'undefined') {
        audioRef.current ??= new AudioContext();
        void audioRef.current.resume().catch(() => undefined);
      }
      setArmed(true);
      toast.success('Armed automatically: the main brain can start this sensor.');
    };
    void tryArm();
  }, [config, armed, toast]);

  // Audio can only start after a tap, so wake it on the first one anywhere on the page.
  useEffect(() => {
    if (!armed) return;
    const wake = () => void audioRef.current?.resume().catch(() => undefined);
    window.addEventListener('pointerdown', wake, { once: true });
    window.addEventListener('keydown', wake, { once: true });
    return () => {
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
  }, [armed]);

  /** From a tap, or from the main brain once armed (`remote`). */
  const start = async (remote = false) => {
    if (!requireConfig(config)) return;
    if (!remote) {
      unlockAudio();
      // Starting by hand also arms it: the audio is unlocked from here on.
      setArmed(true);
    }
    setDeviceOpen(false);
    const engine = new SensorEngine((next) => {
      setState(next);
      if (next.serverDevice) syncFromServer(next.serverDevice);
    });
    engineRef.current = engine;
    await engine.start(
      { ...config, name: config.name.trim(), room: config.room.trim() },
      audioRef.current ?? undefined
    );
  };

  const stop = () => {
    engineRef.current?.stop();
    engineRef.current = null;
  };

  // While armed, check in about once a second and run what the main brain asks for.
  const commandRef = useRef<(command: NwSensorCommand) => void>(() => {});
  useEffect(() => {
    commandRef.current = (command) => {
      if (command === 'start' && !running) void start(true);
      if (command === 'stop' && running) stop();
    };
  });
  const deviceId = config?.id;
  const token = config?.token;
  useEffect(() => {
    if (!armed || !deviceId || !token) return;
    let busy = false;
    const timer = setInterval(async () => {
      if (busy) return;
      busy = true;
      try {
        const res = await fetch('/api/night-watch/standby', {
          method: 'POST',
          headers: { 'content-type': 'application/json', [INGEST_TOKEN_HEADER]: token },
          body: JSON.stringify({ deviceId }),
        });
        const json: { command?: NwSensorCommand | null } = await res.json();
        if (json.command) commandRef.current(json.command);
      } catch {
        // Offline for a moment: try again on the next tick.
      } finally {
        busy = false;
      }
    }, STANDBY_POLL_MS);
    return () => clearInterval(timer);
  }, [armed, deviceId, token]);

  // Keep the screen on while armed and idle, so the page can still hear commands.
  // (The engine holds its own wake lock while running.)
  useEffect(() => {
    if (!armed || running || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    void navigator.wakeLock
      .request('screen')
      .then((l) => {
        if (cancelled) void l.release();
        else lock = l;
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      void lock?.release().catch(() => undefined);
    };
  }, [armed, running]);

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
        <Text variant='hd-lg'>{view === 'main' ? 'Main brain' : 'Sensor'}</Text>
        <Text variant='muted' size='sm'>
          {view === 'main'
            ? "Every sensor's live view on one screen: the sonar spectrum and motion, ten times a second. If this device's sensor is running, it keeps sensing."
            : 'Turns this device into a camera-free room sensor. Audio is analysed here and never recorded or sent: only numbers leave this device.'}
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
                      {config ? (
                        <Text as='span' variant='muted' size='xs'>
                          {[config.name, config.room].filter(Boolean).join(' · ') ||
                            'Saved on this device.'}
                        </Text>
                      ) : (
                        <Text
                          as='span'
                          variant='muted'
                          size='xs'
                          className='flex items-center gap-1.5'
                        >
                          <Spinner className='size-3' /> Loading settings…
                        </Text>
                      )}
                    </span>
                  </AccordionTrigger>
                  {running ? (
                    <Button variant='destructive' className='ml-auto' onClick={stop}>
                      <MicOff /> Stop
                    </Button>
                  ) : (
                    <div className='ml-auto flex gap-2'>
                      {!armed && (
                        <Button
                          variant='outline'
                          onClick={() => void arm()}
                          disabled={!config}
                        >
                          <Hand /> Arm
                        </Button>
                      )}
                      <Button onClick={() => void start()} disabled={!config}>
                        <Mic /> Start sensor
                      </Button>
                    </div>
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
                {state.status === 'running' ? 'Sensor active' : 'Status'}
                <Badge variant={state.status === 'running' ? 'default' : 'outline'}>
                  {state.countdown !== null
                    ? `Recording starts in ${state.countdown}…`
                    : STATUS_LABEL[state.status]}
                </Badge>
                {armed && <Badge variant='secondary'>Armed</Badge>}
              </CardTitle>
              <CardDescription>
                {running
                  ? 'Live graphs are on the main brain and the dashboard, not here, so this device only listens and sends.'
                  : armed
                    ? 'Armed: the main brain can start this sensor. Leave this page open with the screen on.'
                    : 'Start the sensor here, or tap Arm so the main brain can start it. Watch it from the main brain or the dashboard.'}
              </CardDescription>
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
            <CardContent className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
              <StatTile
                label='Mode'
                value={state.mode === 'sonar' ? 'Sonar + passive' : 'Passive only'}
              />
              <StatTile
                label='Frames sent'
                value={state.framesSent}
                hint={
                  state.buffered > 0 ? `${state.buffered} waiting to send` : undefined
                }
              />
              <StatTile
                label='Screen wake lock'
                value={state.wakeLock ? 'Held' : 'Not held'}
              />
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
          <MainBrainView />
        </TabsContent>
      </Tabs>
    </div>
  );
}
