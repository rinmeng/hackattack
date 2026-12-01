'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

import {
  ArrowRight,
  AudioLines,
  Check,
  ChevronDown,
  CircleCheck,
  CircleHelp,
  Mic,
  MicOff,
  Monitor,
  SlidersHorizontal,
  Timer,
  TriangleAlert,
  Waves,
} from 'lucide-react';

import { CopySensorLink } from '@/components/CopySensorLink';
import { PhoneSonarIcon } from '@/components/PhoneSonarIcon';
import { SensorStatus } from '@/components/SensorStatus';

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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui';
import { Spinner } from '@/components/ui/spinner';
import { EmptyState } from '@/components/EmptyState';
import { cn } from '@/lib/utils';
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

const GUIDE = [
  { n: 1, label: 'Allow microphone', icon: Mic },
  { n: 2, label: 'Calibrate', icon: Timer },
  { n: 3, label: 'Start detecting', icon: AudioLines },
  { n: 4, label: 'See results', icon: CircleCheck },
] as const;

/** Which guided step the real mic / calibration / detection state is on. */
function guideStep(status: SensorState['status'], armed: boolean): 1 | 2 | 3 | 4 {
  if (status === 'running') return 4;
  if (status === 'starting' || status === 'sweeping' || status === 'calibrating')
    return 2;
  if (!armed) return 1;
  return 3;
}

if (
  guideStep('idle', false) !== 1 ||
  guideStep('calibrating', true) !== 2 ||
  guideStep('stopped', true) !== 3 ||
  guideStep('running', false) !== 4
) {
  throw new Error('guide step');
}

/** Permission-denied and no-device failures, so the page can say how to fix them. */
function micHelp(message: string | null): string | null {
  if (!message) return null;
  if (/not found|not be found|no microphone|no mic|requested device/i.test(message)) {
    return 'No microphone was found. Plug one in, or pick a different input in your system sound settings, then try again.';
  }
  if (/notallowed|not allowed|permission denied|permission dismissed/i.test(message)) {
    return 'In the address bar, open site settings and set Microphone to Allow. Then try the button again.';
  }
  return null;
}

function Term({ tip, children }: { tip: string; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type='button'
            className='inline-flex cursor-help items-center gap-0.5 underline
              decoration-dotted underline-offset-4'
          />
        }
      >
        {children}
        <CircleHelp className='size-3 opacity-70' aria-hidden />
      </TooltipTrigger>
      <TooltipContent>{tip}</TooltipContent>
    </Tooltip>
  );
}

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
  const [advanced, setAdvanced] = useState(false);
  const [micMessage, setMicMessage] = useState<string | null>(null);
  const [view, setView] = useState<SensorView>('sensor');
  const engineRef = useRef<SensorEngine | null>(null);
  /**
   * One AudioContext for the page, created from a tap (Arm or Start) and kept open
   * between runs, so the main brain can start this sensor later without a new tap.
   */
  const audioRef = useRef<AudioContext | null>(null);
  // Armed: checking in with the server so the main brain can start and stop it.
  const [armed, setArmed] = useState(false);
  const [motionAt, setMotionAt] = useState<string | null>(null);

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
    setAdvanced(true);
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
    } catch (error) {
      const name = error instanceof DOMException ? error.name : '';
      const message =
        name === 'NotFoundError'
          ? 'Requested device not found'
          : name === 'NotAllowedError' || name === 'SecurityError'
            ? 'Permission denied'
            : error instanceof Error
              ? error.message
              : 'Permission denied';
      setMicMessage(message);
      toast.error(micHelp(message) ?? 'Allow the microphone first, then try again.');
      return;
    }
    setMicMessage(null);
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
    setMicMessage(null);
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
    toast.success('Sensor stopped.');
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
    toast.success(
      passiveOnly
        ? 'Passive only is on: this device will not play a tone or raise alerts.'
        : 'Sonar is on again.'
    );
  };

  const caps = state.capabilities;
  // The server's scan end wins: it moves when a rescan is started from the dashboard.
  const scanEnd = Math.max(
    state.scanUntil ?? 0,
    state.startedAt !== null ? state.startedAt + CALIBRATION_MS : 0
  );
  const frame = state.lastFrame;
  const step = guideStep(state.status, armed);
  const help = micHelp(micMessage) ?? micHelp(state.lastError);
  const motion = (frame?.motion ?? 0) > 0;
  const primaryLabel =
    step === 2
      ? state.countdown !== null
        ? `Keep still (${state.countdown})`
        : state.status === 'sweeping'
          ? 'Checking the tone…'
          : 'Calibrating…'
      : step === 3
        ? 'Start detecting'
        : 'Allow microphone';

  useEffect(() => {
    if (!motion) {
      // oxlint-disable-next-line react/set-state-in-effect -- clear the stamp when motion ends
      setMotionAt(null);
      return;
    }
    // oxlint-disable-next-line react/set-state-in-effect -- stamp the first moment motion appears; Date is only known then
    setMotionAt(
      (prev) =>
        prev ??
        new Date().toLocaleTimeString(undefined, {
          hour: 'numeric',
          minute: '2-digit',
          second: '2-digit',
        })
    );
  }, [motion]);

  const scanLeft =
    running && state.startedAt !== null && frame && frame.t < scanEnd
      ? Math.max(0, scanEnd - frame.t)
      : null;
  const status =
    help || state.status === 'error'
      ? {
          kind: 'error' as const,
          label: help ? 'Microphone blocked' : 'Something went wrong',
        }
      : state.countdown !== null
        ? {
            kind: 'busy' as const,
            label: 'Starting…',
            detail: `Keep still (${state.countdown})`,
          }
        : state.status === 'starting'
          ? { kind: 'busy' as const, label: 'Requesting mic…' }
          : state.status === 'sweeping'
            ? { kind: 'busy' as const, label: 'Checking the tone…' }
            : state.status === 'calibrating'
              ? { kind: 'busy' as const, label: 'Calibrating…', detail: 'Keep still' }
              : scanLeft !== null
                ? {
                    kind: 'busy' as const,
                    label: 'Learning the room…',
                    detail: `${Math.ceil(scanLeft / 1000)} s left`,
                    progress: 1 - scanLeft / CALIBRATION_MS,
                  }
                : state.status === 'running' && motion
                  ? {
                      kind: 'motion' as const,
                      label: 'Motion detected!',
                      detail: motionAt ?? 'Just now',
                    }
                  : state.status === 'running'
                    ? { kind: 'listening' as const, label: 'Listening' }
                    : state.status === 'stopped'
                      ? { kind: 'idle' as const, label: 'Stopped' }
                      : armed
                        ? {
                            kind: 'idle' as const,
                            label: 'Armed',
                            detail: 'Ready when you are',
                          }
                        : { kind: 'idle' as const, label: 'Idle' };

  return (
    <TooltipProvider>
      <div className='mx-auto flex max-w-5xl flex-col gap-6 px-4 pt-24 pb-12 sm:px-6'>
        <div className='flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between'>
          <div className='flex flex-col gap-2'>
            <Text variant='hd-lg'>{view === 'main' ? 'Main brain' : 'Sensor'}</Text>
            <Text variant='muted' size='sm'>
              {view === 'main'
                ? "Every sensor's live view on one screen: the sonar spectrum and motion, ten times a second. If this device's sensor is running, it keeps sensing."
                : 'Turns this device into a camera-free room sensor. Audio is analysed here and never recorded or sent: only numbers leave this device.'}
            </Text>
          </div>
          <CopySensorLink size='sm' />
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
              <PhoneSonarIcon /> Sensor
            </TabsTrigger>
            <TabsTrigger value='main'>
              <Monitor /> Main brain
            </TabsTrigger>
          </TabsList>

          {/* Kept mounted so a main brain can keep sensing while it watches the others. */}
          <TabsContent value='sensor' keepMounted className='flex min-w-0 flex-col gap-6'>
            <Card>
              <CardHeader>
                <ol className='grid grid-cols-4 gap-2' aria-label='Setup progress'>
                  {GUIDE.map((item) => {
                    const Icon = item.icon;
                    const done = item.n < step;
                    const current = item.n === step;
                    return (
                      <li
                        key={item.n}
                        className='min-w-0'
                        aria-current={current ? 'step' : undefined}
                      >
                        <span className='mb-2 flex items-center gap-2'>
                          <span
                            className={cn(
                              `step-dot flex size-7 shrink-0 items-center justify-center
                              rounded-full border transition-transform duration-300
                              motion-reduce:transition-none`,
                              done || current
                                ? 'border-transparent bg-[var(--scope-trace)] text-white'
                                : 'bg-background text-muted-foreground'
                            )}
                            data-done={done || undefined}
                            data-current={current || undefined}
                          >
                            {done ? (
                              <Check className='step-pop size-3.5' />
                            ) : (
                              <Icon className='size-3.5' />
                            )}
                          </span>
                        </span>
                        <span className='block h-1 overflow-hidden rounded-full bg-muted'>
                          <span
                            className={cn(
                              `block h-full origin-left bg-[var(--scope-trace)]
                              transition-transform duration-300
                              motion-reduce:transition-none`,
                              item.n <= step ? 'scale-x-100' : 'scale-x-0'
                            )}
                          />
                        </span>
                        <Text
                          as='span'
                          size='xs'
                          variant={current ? 'label' : 'muted'}
                          className='mt-1 block leading-tight'
                        >
                          {item.label}
                        </Text>
                      </li>
                    );
                  })}
                </ol>
                <CardTitle className='flex flex-wrap items-center gap-2 pt-2'>
                  {GUIDE[step - 1].label}
                  {armed && step !== 1 && step !== 4 && (
                    <Badge variant='secondary'>Armed</Badge>
                  )}
                </CardTitle>
                <div aria-live='polite' className='flex flex-col gap-3'>
                  <SensorStatus
                    kind={status.kind}
                    label={status.label}
                    detail={status.detail}
                    progress={status.progress}
                  />
                  {help ? (
                    <Alert variant='destructive'>
                      <MicOff />
                      <AlertTitle>Mic blocked – here&apos;s how to fix it</AlertTitle>
                      <AlertDescription>{help}</AlertDescription>
                    </Alert>
                  ) : step === 1 && state.status !== 'error' ? (
                    <EmptyState
                      icon={Mic}
                      title='Nothing is listening yet'
                      description='Allow the microphone to begin. Nothing is recorded.'
                    />
                  ) : (
                    <Text variant='muted' size='sm'>
                      {step === 2
                        ? 'Keep the room quiet and step back. The sensor is learning what still sounds like.'
                        : step === 3
                          ? 'Armed. The main brain can start this sensor too. Leave this page open with the screen on.'
                          : 'Allow the microphone to try again.'}
                    </Text>
                  )}
                </div>
                {state.countdown !== null && (
                  <div className='flex items-baseline gap-3'>
                    <Text variant='hd-xl' className='tabular-nums'>
                      {state.countdown}
                    </Text>
                    <Text variant='muted' size='sm'>
                      Step back and keep still: recording starts after this.
                    </Text>
                  </div>
                )}
              </CardHeader>
              <CardContent className='flex flex-col gap-4'>
                {step === 3 && !help && (
                  <Text variant='muted' size='sm'>
                    A person changes the echo&apos;s{' '}
                    <Term tip='How fast the sound vibrates, in hertz.'>frequency</Term>{' '}
                    (the{' '}
                    <Term tip='The pitch change when something moves toward or away from the device.'>
                      Doppler
                    </Term>{' '}
                    shift). An{' '}
                    <Term tip='A math step that splits the sound into pitches so a small shift can be seen.'>
                      FFT
                    </Term>{' '}
                    and a{' '}
                    <Term tip='How strong a shift must be before it counts as motion. The default is already set.'>
                      threshold
                    </Term>{' '}
                    decide what counts. Leave both as they are.
                  </Text>
                )}
                <div className='flex flex-col gap-2 sm:flex-row'>
                  {step === 4 ? (
                    <Button
                      size='lg'
                      className='w-full sm:w-auto'
                      nativeButton={false}
                      render={<Link href='/dashboard' />}
                    >
                      See results <ArrowRight />
                    </Button>
                  ) : (
                    <Button
                      size='lg'
                      className='btn-sonar w-full sm:w-auto'
                      disabled={step === 2 || !config}
                      onClick={() => void (step === 1 ? arm() : start())}
                    >
                      {step === 1 ? <Mic /> : <Waves />}
                      {primaryLabel}
                    </Button>
                  )}
                  {running && (
                    <Button
                      size='lg'
                      variant='destructive'
                      className='w-full sm:w-auto'
                      onClick={stop}
                    >
                      <MicOff /> Stop
                    </Button>
                  )}
                </div>
                {step === 4 && (
                  <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
                    <StatTile
                      label='Mode'
                      value={state.mode === 'sonar' ? 'Sonar + passive' : 'Passive only'}
                    />
                    <StatTile
                      label='Frames sent'
                      value={state.framesSent}
                      hint={
                        state.buffered > 0
                          ? `${state.buffered} waiting to send`
                          : undefined
                      }
                    />
                    <StatTile
                      label='Screen wake lock'
                      value={state.wakeLock ? 'Held' : 'Not held'}
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            {state.lastError && !micHelp(state.lastError) && (
              <Alert variant='destructive'>
                <TriangleAlert />
                <AlertTitle>Something went wrong</AlertTitle>
                <AlertDescription>{state.lastError}</AlertDescription>
              </Alert>
            )}

            {running && state.startedAt !== null && frame && frame.t < scanEnd && (
              <Alert>
                <Waves />
                <AlertTitle>
                  Scanning background noise: {Math.ceil((scanEnd - frame.t) / 1000)} s
                  left
                </AlertTitle>
                <AlertDescription>
                  Keep the room quiet and still. Anything clearly louder or busier than
                  this afterwards asks &ldquo;Was this you?&rdquo; on the dashboard.
                </AlertDescription>
              </Alert>
            )}

            {caps?.reason && (
              <Alert>
                <AudioLines />
                <AlertTitle>Passive only</AlertTitle>
                <AlertDescription>{caps.reason}</AlertDescription>
              </Alert>
            )}

            <div className='flex flex-col gap-3'>
              <Button
                variant='ghost'
                className='w-fit'
                aria-expanded={advanced}
                onClick={() => setAdvanced((open) => !open)}
              >
                <SlidersHorizontal />
                Advanced
                <ChevronDown
                  className={cn(
                    'transition-transform motion-reduce:transition-none',
                    advanced && 'rotate-180'
                  )}
                />
              </Button>
              {!advanced && (
                <Text variant='muted' size='xs'>
                  Device name, room, and token are under Advanced.
                </Text>
              )}
            </div>

            <div
              className={cn(
                `grid transition-[grid-template-rows] duration-300
                motion-reduce:transition-none`,
                advanced ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
              )}
              aria-hidden={!advanced}
            >
              <div className='overflow-hidden'>
                <Card>
                  <Accordion
                    value={config && deviceOpen ? ['device'] : []}
                    onValueChange={(value) => setDeviceOpen(value.includes('device'))}
                  >
                    <AccordionItem value='device'>
                      <CardHeader className='flex flex-row items-center gap-3'>
                        <AccordionTrigger
                          className='flex-row-reverse items-center justify-end gap-3 py-0
                            hover:no-underline
                            **:data-[slot=accordion-trigger-icon]:ml-0!'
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
                                  role:
                                    e.target.value === 'entrance'
                                      ? 'entrance'
                                      : 'interior',
                                })
                              }
                            >
                              <NativeSelectOption value='interior'>
                                Interior room
                              </NativeSelectOption>
                              <NativeSelectOption value='entrance'>
                                Entrance
                              </NativeSelectOption>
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
                              Passive only (pets): no inaudible tone, so this device logs
                              sound but never alerts
                            </FieldLabel>
                          </Field>
                          <Text variant='caption' size='xs' className='sm:col-span-2'>
                            Device id:{' '}
                            <span className='font-mono'>{config?.id ?? '…'}</span>
                          </Text>
                        </CardContent>
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </Card>
              </div>
            </div>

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
                    Sonar is checked when you start: Chrome on a MacBook usually passes,
                    and some phones do too. If the tone doesn&apos;t come back, the sensor
                    runs passive only and says why.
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
    </TooltipProvider>
  );
}
