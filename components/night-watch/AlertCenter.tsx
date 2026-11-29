'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Bell, BellOff, BellRing } from 'lucide-react';

import { AlertToast } from '@/components/night-watch/AlertToast';
import { Text } from '@/components/Text';
import { Button, NativeSelect, NativeSelectOption } from '@/components/ui';
import { useNightWatchStream } from '@/hooks/use-night-watch-stream';
import { useToast } from '@/hooks/use-toast';
import {
  ALERT_SOUNDS,
  DEFAULT_ALERT_SOUND,
  isAlertSound,
  playAlertSound,
} from '@/lib/night-watch/alert-sounds';
import { DURATIONS } from '@/lib/durations';
import { answerEvent } from '@/lib/night-watch/client-api';
import { ALERT_FRESH_MS, AUTO_CONFIRM_S } from '@/lib/night-watch/constants';
import { deviceNames } from '@/lib/night-watch/format';
import type { NwAlertSound, NwEventRow } from '@/lib/types';

const isUnanswered = (e: NwEventRow) => e.resolved_at === null && e.status === 'pending';

const noop = () => undefined;

const SOUND_STORAGE_KEY = 'night-watch:alert-sound';
const ENABLED_STORAGE_KEY = 'night-watch:alerts-enabled';

/**
 * Turns each new event into a "Was this you?" toast (with Yes / No), a browser
 * notification and the chosen alert sound. The Yes button counts down, and at zero
 * it answers "Yes, me" by itself; either way the toast shows a check and closes. Sound and notifications need a click first ("Enable
 * alerts"), which also asks for notification permission.
 */
export function AlertCenter() {
  const { events, devices, serverTime, patchEvent, vacation } = useNightWatchStream();
  const away = vacation?.on ?? false;
  const { toast } = useToast();
  const [enabled, setEnabled] = useState(false);
  // Unknown until the user clicks Enable (it's read then, not during render).
  const [permission, setPermission] = useState<
    NotificationPermission | 'unsupported' | null
  >(null);
  const [sound, setSound] = useState<NwAlertSound>(DEFAULT_ALERT_SOUND);
  const audioRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(SOUND_STORAGE_KEY);
    // oxlint-disable-next-line react/set-state-in-effect -- syncing once from localStorage (an external system) after mount; reading it during render would break hydration
    if (isAlertSound(saved)) setSound(saved);
    if (localStorage.getItem(ENABLED_STORAGE_KEY) !== '1') return;
    // Alerts were left on last visit. Notifications work straight away, but the
    // browser keeps audio blocked until the first click or key press on the page.
    setPermission(
      typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
    );
    setEnabled(true);
    const unlock = () => {
      audioRef.current ??= new AudioContext();
      void audioRef.current.resume();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);
  // Events already alerted on, so each one alerts once.
  const seenRef = useRef<Set<string> | null>(null);
  // Auto-confirm countdowns, by event id.
  const timersRef = useRef(new Map<string, ReturnType<typeof setInterval>>());
  // Latest events, so a countdown can tell if the event was answered elsewhere.
  const eventsRef = useRef(events);
  useEffect(() => {
    eventsRef.current = events;
  }, [events]);

  const stopCountdown = useCallback((id: string) => {
    clearInterval(timersRef.current.get(id));
    timersRef.current.delete(id);
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const t of timers.values()) clearInterval(t);
      timers.clear();
      void audioRef.current?.close().catch(() => undefined);
      audioRef.current = null;
    };
  }, []);

  const names = useMemo(() => deviceNames(devices), [devices]);

  // Toast when a sensor drops off or comes back. Null until the first list arrives,
  // so devices already offline on load don't toast.
  const onlineRef = useRef<Map<string, boolean> | null>(null);
  useEffect(() => {
    const previous = onlineRef.current;
    onlineRef.current = new Map(devices.map((d) => [d.device.id, d.online]));
    if (!previous) return;
    for (const d of devices) {
      const was = previous.get(d.device.id);
      if (was === undefined || was === d.online) continue;
      const name = names.get(d.device.id) ?? d.device.name;
      if (d.online) {
        toast.success(`${name} reconnected`);
      } else {
        toast.warning(`${name} disconnected`, {
          description: 'It stopped sending. Its graphs are frozen until it comes back.',
        });
      }
    }
  }, [devices, names, toast]);
  const open = events.filter(
    (e) => isUnanswered(e) && serverTime - Date.parse(e.ts) < ALERT_FRESH_MS
  );

  // Answers straight from the toast; the event stays in the Anomalies audit log.
  // "Yes, me" turns the same toast into a check mark, which then closes itself.
  const answer = useCallback(
    async (id: string, action: 'confirm' | 'deny') => {
      stopCountdown(id);
      // A custom toast has no built-in close on click, so "Not me" closes it here.
      if (action === 'deny') toast.dismiss(id);
      try {
        patchEvent(await answerEvent(id, action));
        if (action === 'confirm') {
          toast.custom(
            () => <AlertToast title='' secondsLeft={null} onYes={noop} onNo={noop} />,
            { id, duration: Infinity }
          );
          // The toast was created with duration Infinity, so close it by hand.
          setTimeout(() => toast.dismiss(id), DURATIONS.TOAST_CHECK);
        } else {
          toast.success('Logged as not you.');
        }
      } catch (error) {
        toast.dismiss(id);
        toast.error(
          error instanceof Error ? error.message : 'Could not save the answer.'
        );
      }
    },
    [patchEvent, toast, stopCountdown]
  );

  useEffect(() => {
    if (!seenRef.current) {
      // First render: everything already on screen counts as seen.
      seenRef.current = new Set(events.map((e) => e.id));
      return;
    }
    for (const e of events) {
      if (seenRef.current.has(e.id)) continue;
      seenRef.current.add(e.id);
      if (!isUnanswered(e) || serverTime - Date.parse(e.ts) > ALERT_FRESH_MS) continue;
      const room = names.get(e.device_id) ?? e.device_id;
      const title = away
        ? `Activity in ${room} during vacation mode`
        : `Activity in ${room}. Was this you?`;
      if (away) {
        // Nobody is expected home: no "Yes, me" countdown. The server phones the alert
        // number; answer it from the Anomalies tab.
        toast.error(title, {
          description: 'Calling your phone. Answer it in the Anomalies tab.',
          duration: DURATIONS.TOAST_LONG,
        });
      }
      const show = (secondsLeft: number) =>
        toast.custom(
          () => (
            <AlertToast
              title={title}
              secondsLeft={secondsLeft}
              onYes={() => void answer(e.id, 'confirm')}
              onNo={() => void answer(e.id, 'deny')}
            />
          ),
          { id: e.id, duration: Infinity }
        );
      let left = AUTO_CONFIRM_S;
      if (!away) show(left);
      if (!away)
        timersRef.current.set(
          e.id,
          setInterval(() => {
            left -= 1;
            const latest = eventsRef.current.find((x) => x.id === e.id);
            if (latest && !isUnanswered(latest)) {
              // Answered somewhere else (Anomalies tab, another dashboard).
              stopCountdown(e.id);
              toast.dismiss(e.id);
            } else if (left <= 0) {
              void answer(e.id, 'confirm');
            } else {
              show(left);
            }
          }, 1_000)
        );
      if (enabled && permission === 'granted') {
        try {
          new Notification(title, {
            body: `${e.reason}. Answer on the dashboard.`,
            tag: e.id,
          });
        } catch {
          // Some browsers only allow notifications from a service worker.
        }
      }
      if (enabled && audioRef.current) playAlertSound(audioRef.current, sound);
    }
  }, [
    events,
    enabled,
    permission,
    names,
    serverTime,
    toast,
    answer,
    stopCountdown,
    sound,
    away,
  ]);

  const enable = async () => {
    audioRef.current ??= new AudioContext();
    await audioRef.current.resume();
    if (typeof Notification === 'undefined') {
      setPermission('unsupported');
    } else if (Notification.permission === 'default') {
      setPermission(await Notification.requestPermission());
    } else {
      setPermission(Notification.permission);
    }
    setEnabled(true);
    localStorage.setItem(ENABLED_STORAGE_KEY, '1');
    playAlertSound(audioRef.current, sound);
  };

  const mute = () => {
    setEnabled(false);
    localStorage.setItem(ENABLED_STORAGE_KEY, '0');
  };

  // Picking a sound saves it and plays a preview (the change is a user gesture,
  // so the browser lets audio start).
  const pickSound = async (next: NwAlertSound) => {
    setSound(next);
    localStorage.setItem(SOUND_STORAGE_KEY, next);
    audioRef.current ??= new AudioContext();
    await audioRef.current.resume();
    playAlertSound(audioRef.current, next);
  };

  return (
    <div className='flex flex-wrap items-center gap-3 border p-3'>
      {open.length > 0 ? (
        <BellRing className='size-4 text-destructive' />
      ) : (
        <Bell className='size-4' />
      )}
      <div className='flex flex-col'>
        <Text variant='label' size='sm'>
          {open.length === 0
            ? 'Nothing waiting for an answer'
            : `${open.length} waiting for an answer`}
        </Text>
        <Text variant='muted' size='xs'>
          Notifications{' '}
          {permission === null
            ? 'not asked yet'
            : permission === 'unsupported'
              ? 'not supported here'
              : permission}
          .
        </Text>
      </div>
      <div className='ml-auto flex items-center gap-2'>
        <Text variant='muted' size='xs'>
          Sound
        </Text>
        <NativeSelect
          aria-label='Alert sound'
          size='sm'
          value={sound}
          onChange={(ev) => {
            if (isAlertSound(ev.target.value)) void pickSound(ev.target.value);
          }}
        >
          {ALERT_SOUNDS.map((s) => (
            <NativeSelectOption key={s.value} value={s.value}>
              {s.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {enabled ? (
          <Button size='sm' variant='outline' onClick={mute}>
            <BellOff /> Mute alerts
          </Button>
        ) : (
          <Button size='sm' onClick={() => void enable()}>
            <Bell /> Enable alert sounds and notifications
          </Button>
        )}
      </div>
    </div>
  );
}
