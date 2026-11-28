'use client';

import { useState, useTransition } from 'react';

import { Check, Search } from 'lucide-react';

import { Text } from '@/components/Text';
import { Button } from '@/components/ui';
import { useToast } from '@/hooks/use-toast';
import { acceptDriftAction, checkDriftAction } from '@/app/night-watch/actions';
import { slotLabel } from '@/lib/night-watch/time';
import type { NwDriftItem } from '@/lib/types';

export function DriftPanel({ rooms }: { rooms: Record<string, string> }) {
  const { toast } = useToast();
  const [items, setItems] = useState<NwDriftItem[] | null>(null);
  const [pending, start] = useTransition();

  // One row per device and slot (features of a slot are accepted together).
  const slots = [
    ...new Map(
      (items ?? []).map((i) => [`${i.device_id}:${i.hour_of_week}`, i])
    ).values(),
  ];

  return (
    <div className='flex flex-col gap-3'>
      <Button
        variant='outline'
        className='w-fit'
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await checkDriftAction();
            if (r.ok) setItems(r.data);
            else toast.error(r.error);
          })
        }
      >
        <Search /> {pending ? 'Checking…' : 'Check the last 7 days for routine changes'}
      </Button>
      {items !== null && slots.length === 0 && (
        <Text variant='muted' size='sm'>
          No routine changes: the last 7 days match the baselines.
        </Text>
      )}
      {slots.map((i) => (
        <div
          key={`${i.device_id}:${i.hour_of_week}`}
          className='flex flex-col gap-2 border p-3 sm:flex-row sm:items-center
            sm:justify-between'
        >
          <Text size='sm'>
            <strong>{rooms[i.device_id] ?? i.device_id}</strong>,{' '}
            {slotLabel(i.hour_of_week)}: your routine changed here ({i.feature}{' '}
            {i.baselineMedian.toFixed(1)} → {i.recentMedian.toFixed(1)}). Accept as new
            normal?
          </Text>
          <Button
            size='sm'
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await acceptDriftAction(i.device_id, i.hour_of_week);
                if (!r.ok) {
                  toast.error(r.error);
                  return;
                }
                toast.success('Accepted as the new normal.');
                setItems((cur) =>
                  (cur ?? []).filter(
                    (x) =>
                      !(x.device_id === i.device_id && x.hour_of_week === i.hour_of_week)
                  )
                );
              })
            }
          >
            <Check /> Accept
          </Button>
        </div>
      ))}
    </div>
  );
}
