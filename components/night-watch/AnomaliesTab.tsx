'use client';

import { useState } from 'react';

import { Check, ShieldAlert, X } from 'lucide-react';

import { EmptyState } from '@/components/EmptyState';
import { Text } from '@/components/Text';
import {
  Badge,
  Button,
  Card,
  CardContent,
  Field,
  FieldLabel,
  Switch,
} from '@/components/ui';
import { useNightWatchStream } from '@/hooks/use-night-watch-stream';
import { useToast } from '@/hooks/use-toast';
import { answerEvent } from '@/lib/night-watch/client-api';
import { deviceNames, fmtTime } from '@/lib/night-watch/format';
import type { NwEventRow } from '@/lib/types';

/** Badge per answer. Older events from the learned mode may carry other statuses. */
function statusBadge(status: string): {
  label: string;
  variant: 'secondary' | 'outline' | 'destructive';
} {
  if (status === 'confirmed_me') return { label: 'You', variant: 'outline' };
  if (status === 'denied') return { label: 'Not you', variant: 'destructive' };
  if (status === 'pending' || status === 'escalated') {
    return { label: 'Unanswered', variant: 'secondary' };
  }
  return { label: 'Logged', variant: 'outline' };
}

const isUnanswered = (e: NwEventRow) =>
  e.resolved_at === null && (e.status === 'pending' || e.status === 'escalated');

/** Audit log of everything that rose above a sensor's background scan. */
export function AnomaliesTab() {
  const { events, devices, patchEvent } = useNightWatchStream();
  const { toast } = useToast();
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const names = deviceNames(devices);

  const visible = events.filter((e) => !onlyOpen || isUnanswered(e));

  const answer = async (event: NwEventRow, action: 'confirm' | 'deny') => {
    setBusy(event.id);
    try {
      patchEvent(await answerEvent(event.id, action));
      toast.success(action === 'confirm' ? 'Logged as you.' : 'Logged as not you.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save the answer.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className='flex flex-col gap-4'>
      <Field orientation='horizontal'>
        <Switch id='nw-only-open' checked={onlyOpen} onCheckedChange={setOnlyOpen} />
        <FieldLabel htmlFor='nw-only-open'>Only unanswered</FieldLabel>
      </Field>

      {visible.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title='Nothing logged'
          description='Activity above a sensor’s background noise shows up here.'
        />
      ) : (
        <ol className='flex flex-col gap-3 border-l pl-4'>
          {visible.map((e) => {
            const badge = statusBadge(e.status);
            return (
              <li key={e.id}>
                <Card size='sm'>
                  <CardContent
                    className='flex flex-col gap-3 sm:flex-row sm:items-start
                      sm:justify-between'
                  >
                    <div className='flex flex-col gap-1'>
                      <div className='flex flex-wrap items-center gap-2'>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                        <Text variant='label' size='sm'>
                          {names.get(e.device_id) ?? e.device_id}
                        </Text>
                        <Text variant='muted' size='xs'>
                          {fmtTime(e.ts)} – {fmtTime(e.last_ts).slice(4)}
                        </Text>
                        {e.simulated && <Badge variant='outline'>simulated</Badge>}
                      </div>
                      <Text variant='muted' size='xs'>
                        {e.reason || 'activity above the background noise'} · z sound{' '}
                        {(e.z_passive ?? 0).toFixed(1)}, z motion{' '}
                        {(e.z_motion ?? 0).toFixed(1)}
                        {e.sensors_agreed.length > 0 &&
                          ` · also heard by ${e.sensors_agreed
                            .map((id) => names.get(id) ?? id)
                            .join(', ')}`}
                      </Text>
                    </div>
                    {isUnanswered(e) && (
                      <div className='flex shrink-0 flex-col gap-2'>
                        <Text variant='label' size='xs'>
                          Was this you?
                        </Text>
                        <div className='flex gap-2'>
                          <Button
                            size='sm'
                            variant='outline'
                            disabled={busy === e.id}
                            onClick={() => void answer(e, 'confirm')}
                          >
                            <Check /> Yes
                          </Button>
                          <Button
                            size='sm'
                            variant='destructive'
                            disabled={busy === e.id}
                            onClick={() => void answer(e, 'deny')}
                          >
                            <X /> No
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
