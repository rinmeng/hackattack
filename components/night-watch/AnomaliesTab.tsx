'use client';

import { useState } from 'react';

import { Check, ShieldAlert, X } from 'lucide-react';

import { EmptyState } from '@/components/EmptyState';
import { answerEvent } from '@/lib/night-watch/client-api';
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
import { deviceNames, fmtTime, TIER_LABEL, tierVariant } from '@/lib/night-watch/format';
import { isTier } from '@/lib/night-watch/fusion';
import type { NwEventRow } from '@/lib/types';

const STATUS_LABEL: Record<string, string> = {
  pending: 'Waiting for an answer',
  escalated: 'Escalated: no answer yet',
  confirmed_me: 'You said: this was me',
  denied: 'You said: not me',
  auto_logged: 'Logged automatically',
};

export function EventExplanation({
  event,
  names,
}: {
  event: NwEventRow;
  names: Map<string, string>;
}) {
  return (
    <ul className='list-disc space-y-0.5 pl-5 text-xs text-muted-foreground'>
      <li>{event.reason || 'activity above baseline'}</li>
      <li>
        z sound {(event.z_passive ?? 0).toFixed(1)}, z motion{' '}
        {(event.z_motion ?? 0).toFixed(1)}
      </li>
      {event.sensors_agreed.length > 0 && (
        <li>
          Also heard by:{' '}
          {event.sensors_agreed.map((id) => names.get(id) ?? id).join(', ')}
        </li>
      )}
      {event.rule && <li>Rule: {event.rule}</li>}
      {event.context && <li>Context: {event.context}</li>}
      {event.raw_tier !== event.tier && (
        <li>
          Tier before context:{' '}
          {isTier(event.raw_tier) ? TIER_LABEL[event.raw_tier] : event.raw_tier}
        </li>
      )}
    </ul>
  );
}

export function AnomaliesTab() {
  const { events, devices, patchEvent } = useNightWatchStream();
  const { toast } = useToast();
  const [showLogs, setShowLogs] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const names = deviceNames(devices);

  const visible = events.filter((e) => showLogs || e.tier !== 'log');

  const answer = async (event: NwEventRow, action: 'confirm' | 'deny') => {
    setBusy(event.id);
    try {
      patchEvent(await answerEvent(event.id, action));
      toast.success(
        action === 'confirm'
          ? 'Marked as you. It counts as normal now.'
          : 'Marked as not you.'
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save the answer.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className='flex flex-col gap-4'>
      <Field orientation='horizontal'>
        <Switch id='nw-show-logs' checked={showLogs} onCheckedChange={setShowLogs} />
        <FieldLabel htmlFor='nw-show-logs'>Show logged (non-alert) events</FieldLabel>
      </Field>

      {visible.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title='No anomalies'
          description='Nothing unusual in the last two weeks.'
        />
      ) : (
        <ol className='flex flex-col gap-3 border-l pl-4'>
          {visible.map((e) => {
            const open =
              (e.status === 'pending' || e.status === 'escalated') &&
              e.resolved_at === null;
            return (
              <li key={e.id}>
                <Card size='sm'>
                  <CardContent
                    className='flex flex-col gap-3 sm:flex-row sm:items-start
                      sm:justify-between'
                  >
                    <div className='flex flex-col gap-1'>
                      <div className='flex flex-wrap items-center gap-2'>
                        <Badge variant={tierVariant(e.tier)}>
                          {isTier(e.tier) ? TIER_LABEL[e.tier] : e.tier}
                        </Badge>
                        <Text variant='label' size='sm'>
                          {names.get(e.device_id) ?? e.device_id}
                        </Text>
                        <Text variant='muted' size='xs'>
                          {fmtTime(e.ts)} – {fmtTime(e.last_ts).slice(4)}
                        </Text>
                        {e.simulated && <Badge variant='outline'>simulated</Badge>}
                      </div>
                      <Text variant='muted' size='xs'>
                        {STATUS_LABEL[e.status] ?? e.status}
                      </Text>
                      <EventExplanation event={e} names={names} />
                    </div>
                    {open && (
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
