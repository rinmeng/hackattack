'use client';

import { useTransition } from 'react';

import { RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui';
import { useToast } from '@/hooks/use-toast';
import { rebuildBaselinesAction } from '@/app/night-watch/actions';

export function RebuildButton() {
  const { toast } = useToast();
  const [pending, start] = useTransition();
  return (
    <Button
      variant='outline'
      className='w-fit'
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await rebuildBaselinesAction();
          if (r.ok)
            toast.success(
              `Rebuilt ${r.data.slots} baseline slots from confirmed-normal data.`
            );
          else toast.error(r.error);
        })
      }
    >
      <RefreshCw /> {pending ? 'Rebuilding…' : 'Rebuild baselines from history'}
    </Button>
  );
}
