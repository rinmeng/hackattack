import { useContext } from 'react';

import { NightWatchStreamContext } from '@/contexts/NightWatchStreamContext';

export function useNightWatchStream() {
  const context = useContext(NightWatchStreamContext);
  if (context === undefined) {
    throw new Error('useNightWatchStream must be used within a NightWatchStreamProvider');
  }
  return context;
}
