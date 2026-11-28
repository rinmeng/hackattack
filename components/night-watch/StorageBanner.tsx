import { DatabaseZap, KeyRound } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui';
import type { NwStorageMode } from '@/lib/types';

interface StorageBannerProps {
  storage: NwStorageMode;
  tokenConfigured: boolean;
}

/** Warns when data lives only in memory, or when sensors can't authenticate. */
export function StorageBanner({ storage, tokenConfigured }: StorageBannerProps) {
  return (
    <div className='flex flex-col gap-3'>
      {storage === 'memory' && (
        <Alert>
          <DatabaseZap />
          <AlertTitle>In-memory mode</AlertTitle>
          <AlertDescription>
            Supabase isn&apos;t configured, so readings and events live in this server
            process only and vanish on restart. Set the Supabase env vars (see README) to
            keep them.
          </AlertDescription>
        </Alert>
      )}
      {!tokenConfigured && (
        <Alert variant='destructive'>
          <KeyRound />
          <AlertTitle>No ingest token</AlertTitle>
          <AlertDescription>
            Set NIGHT_WATCH_INGEST_TOKEN in .env.local (see .env.example). Until then
            sensors, the simulator and the arrival shortcut are refused.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
