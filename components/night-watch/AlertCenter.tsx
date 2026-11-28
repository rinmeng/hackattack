'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Bell, BellOff, BellRing } from 'lucide-react';

import { Text } from '@/components/Text';
import { Button } from '@/components/ui';
import { useNightWatchStream } from '@/hooks/use-night-watch-stream';
import { useToast } from '@/hooks/use-toast';
import { answerEvent } from '@/lib/night-watch/client-api';
import { ALERT_FRESH_MS } from '@/lib/night-watch/constants';
import { deviceNames } from '@/lib/night-watch/format';
import type { NwEventRow } from '@/lib/types';

const isUnanswered = (e: NwEventRow) => e.resolved_at === null && e.status === 'pending';

/** Short Web Audio beep. */
function beep(ctx: AudioContext) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = 880;
  const t = ctx.currentTime;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.15, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.2);
}

/**
 * Turns each new event into a "Was this you?" toast (with Yes / No), a browser
 * notification and a beep. Sound and notifications need a click first ("Enable
 * alerts"), which also asks for notification permission.
 */
export function AlertCenter() {
  const { events, devices, serverTime, patchEvent } = useNightWatchStream();
  const { toast } = useToast();
  const [enabled, setEnabled] = useState(false);
  // Unknown until the user clicks Enable (it's read then, not during render).
  const [permission, setPermission] = useState<
    NotificationPermission | 'unsupported' | null
  >(null);
  const audioRef = useRef<AudioContext | null>(null);
  // Events already alerted on, so each one alerts once.
  const seenRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    return () => {
      void audioRef.current?.close().catch(() => undefined);
      audioRef.current = null;
    };
  }, []);

  const names = useMemo(() => deviceNames(devices), [devices]);
  const open = events.filter(
    (e) => isUnanswered(e) && serverTime - Date.parse(e.ts) < ALERT_FRESH_MS
  );

  // Answers straight from the toast; the event stays in the Anomalies audit log.
  const answer = useCallback(
    async (id: string, action: 'confirm' | 'deny') => {
      try {
        patchEvent(await answerEvent(id, action));
        toast.success(action === 'confirm' ? 'Logged as you.' : 'Logged as not you.');
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Could not save the answer.'
        );
      }
    },
    [patchEvent, toast]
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
      const title = `Activity in ${names.get(e.device_id) ?? e.device_id}. Was this you?`;
      toast.warning(title, {
        description: e.reason,
        duration: Infinity,
        action: { label: 'Yes, me', onClick: () => void answer(e.id, 'confirm') },
        cancel: { label: 'Not me', onClick: () => void answer(e.id, 'deny') },
      });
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
      if (enabled && audioRef.current) beep(audioRef.current);
    }
  }, [events, enabled, permission, names, serverTime, toast, answer]);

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
    beep(audioRef.current);
  };

  return (
    <div className='flex flex-wrap items-center gap-3 border p-3'>
      {open.length > 0 ? (
        <BellRing className='size-4 text-destructive' />
      ) : (
        <Bell className='size-4' />
      )}
      <Text variant='label' size='sm'>
        {open.length === 0
          ? 'Nothing waiting for an answer'
          : `${open.length} waiting for an answer`}
      </Text>
      <Text variant='muted' size='xs'>
        Notifications:{' '}
        {permission === null
          ? 'not asked yet'
          : permission === 'unsupported'
            ? 'not supported here'
            : permission}
      </Text>
      <div className='ml-auto'>
        {enabled ? (
          <Button size='sm' variant='outline' onClick={() => setEnabled(false)}>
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
