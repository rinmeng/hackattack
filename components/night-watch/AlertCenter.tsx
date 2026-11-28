'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Bell, BellOff, BellRing } from 'lucide-react';

import { Text } from '@/components/Text';
import { Badge, Button } from '@/components/ui';
import { useNightWatchStream } from '@/hooks/use-night-watch-stream';
import { useToast } from '@/hooks/use-toast';
import { ALERT_FRESH_MS, ESCALATION_REPEAT_MS } from '@/lib/night-watch/constants';
import { answerEvent } from '@/lib/night-watch/client-api';
import { deviceNames } from '@/lib/night-watch/format';
import type { NwEventRow } from '@/lib/types';

const isOpenAlert = (e: NwEventRow) =>
  e.tier !== 'log' &&
  e.resolved_at === null &&
  (e.status === 'pending' || e.status === 'escalated');

/** Short Web Audio beep; escalations are louder, lower and repeat. */
function beep(ctx: AudioContext, loud: boolean) {
  const pattern = loud ? [0, 0.25, 0.5] : [0];
  for (const offset of pattern) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = loud ? 'square' : 'sine';
    osc.frequency.value = loud ? 660 : 880;
    const t = ctx.currentTime + offset;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(loud ? 0.5 : 0.15, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }
}

/**
 * Turns new notify/escalate events into a toast, a browser notification and a beep.
 * Sound and notifications need a click first ("Enable alerts"), which also asks for
 * notification permission.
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
  // Events already seen at this tier, so each alert fires once per tier.
  const seenRef = useRef<Map<string, string> | null>(null);

  useEffect(() => {
    return () => {
      void audioRef.current?.close().catch(() => undefined);
      audioRef.current = null;
    };
  }, []);

  const names = useMemo(() => deviceNames(devices), [devices]);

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
  const openAlerts = events.filter(
    (e) => isOpenAlert(e) && serverTime - Date.parse(e.ts) < ALERT_FRESH_MS
  );
  const escalated = openAlerts.filter((e) => e.tier === 'escalate');

  useEffect(() => {
    const seen = seenRef.current;
    if (!seen) {
      // First render: everything already on screen counts as seen.
      seenRef.current = new Map(events.map((e) => [e.id, e.tier]));
      return;
    }
    for (const e of events) {
      const before = seen.get(e.id);
      seen.set(e.id, e.tier);
      if (before === e.tier || !isOpenAlert(e)) continue;
      if (serverTime - Date.parse(e.ts) > ALERT_FRESH_MS) continue;
      const where = names.get(e.device_id) ?? e.device_id;
      const title =
        e.tier === 'escalate'
          ? `Escalated: ${where}`
          : `Activity in ${where}. Was this you?`;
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
      if (enabled && audioRef.current) beep(audioRef.current, e.tier === 'escalate');
    }
  }, [events, enabled, permission, names, serverTime, toast, answer]);

  // Escalations repeat until answered.
  const hasEscalation = escalated.length > 0;
  useEffect(() => {
    if (!enabled || !hasEscalation) return;
    const timer = setInterval(() => {
      if (audioRef.current) beep(audioRef.current, true);
    }, ESCALATION_REPEAT_MS);
    return () => clearInterval(timer);
  }, [enabled, hasEscalation]);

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
    beep(audioRef.current, false);
  };

  const disable = () => setEnabled(false);

  return (
    <div className='flex flex-wrap items-center gap-3 border p-3'>
      {hasEscalation ? (
        <BellRing className='size-4 text-destructive' />
      ) : (
        <Bell className='size-4' />
      )}
      <Text variant='label' size='sm'>
        {openAlerts.length === 0
          ? 'No open alerts'
          : `${openAlerts.length} open alert${openAlerts.length === 1 ? '' : 's'}`}
      </Text>
      {hasEscalation && <Badge variant='destructive'>{escalated.length} escalated</Badge>}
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
          <Button size='sm' variant='outline' onClick={disable}>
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
