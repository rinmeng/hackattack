'use client';

import { useState } from 'react';

import { format } from 'date-fns';
import { PhoneCall, Plane } from 'lucide-react';

import { SITE_NAME } from '@/config/site';
import { Text } from '@/components/Text';
import { Button, Switch } from '@/components/ui';
import { useNightWatchStream } from '@/hooks/use-night-watch-stream';
import { useToast } from '@/hooks/use-toast';
import { updateVacation } from '@/lib/night-watch/client-api';

/**
 * Vacation mode toggle: while on, nobody is expected home, so any motion phones the
 * alert number (Twilio) instead of asking "Was this you?". Also places a test call.
 */
export function VacationMode() {
  const { vacation, setVacation } = useNightWatchStream();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const on = vacation?.on ?? false;
  const last = vacation?.lastCall ?? null;

  const run = async (body: { on: boolean } | { test: true }) => {
    setBusy(true);
    try {
      setVacation(await updateVacation(body));
      if ('test' in body) toast.success('Test call placed. Your phone should ring.');
      else toast.info(body.on ? 'Vacation mode on' : 'Vacation mode off');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not update.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`flex flex-wrap items-center gap-3 border p-3
        ${on ? 'border-destructive/60 bg-destructive/5' : ''}`}
    >
      <Plane className={`size-4 ${on ? 'text-destructive' : ''}`} />
      <div className='flex flex-col'>
        <Text variant='label' size='sm'>
          Vacation mode
        </Text>
        <Text variant='muted' size='xs'>
          {on && vacation?.since
            ? `On since ${format(vacation.since, 'MMM d, h:mm a')}. Any motion calls your phone; when you pick up, ${SITE_NAME} asks if you are safe.`
            : 'Expect nobody home: any motion calls your phone instead of asking. On pickup, Alfred runs a natural safety check-in when Bland or HF_TOKEN is set.'}
          {vacation &&
            !vacation.callsConfigured &&
            ` Calls are off until ${vacation.missingEnv.join(', ')} ${vacation.missingEnv.length > 1 ? 'are' : 'is'} set in .env.local.`}
          {last &&
            vacation?.callsConfigured &&
            ` Last call ${format(last.at, 'h:mm:ss a')}: ${
              last.ok ? 'placed' : `failed: ${last.error}`
            }.`}
        </Text>
      </div>
      <div className='ml-auto flex items-center gap-3'>
        <Button
          size='sm'
          variant='outline'
          disabled={busy || !vacation?.callsConfigured}
          onClick={() => void run({ test: true })}
        >
          <PhoneCall /> Test call
        </Button>
        <Switch
          aria-label='Vacation mode'
          checked={on}
          disabled={busy || vacation === null}
          onCheckedChange={(checked) => void run({ on: checked })}
        />
      </div>
    </div>
  );
}
