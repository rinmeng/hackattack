'use client';

import { createContext, useEffect, useMemo, useState } from 'react';

import type {
  NwDeviceLive,
  NwEventRow,
  NwStorageMode,
  NwStreamMessage,
} from '@/lib/types';

export interface NightWatchStreamValue {
  connected: boolean;
  storage: NwStorageMode;
  serverTime: number;
  devices: NwDeviceLive[];
  events: NwEventRow[];
  /** Applies a local change (e.g. an answered event) before the next tick confirms it. */
  patchEvent: (event: NwEventRow) => void;
}

export const NightWatchStreamContext = createContext<NightWatchStreamValue | undefined>(
  undefined
);

function mergeEvents(current: NwEventRow[], incoming: NwEventRow[]): NwEventRow[] {
  const byId = new Map(current.map((e) => [e.id, e]));
  for (const e of incoming) byId.set(e.id, e);
  return [...byId.values()].sort((a, b) => b.ts.localeCompare(a.ts));
}

interface ProviderProps {
  initialDevices: NwDeviceLive[];
  initialEvents: NwEventRow[];
  storage: NwStorageMode;
  serverTime: number;
  children: React.ReactNode;
}

/** One EventSource to /api/night-watch/stream for the whole dashboard. */
export function NightWatchStreamProvider({
  initialDevices,
  initialEvents,
  storage: initialStorage,
  serverTime: initialServerTime,
  children,
}: ProviderProps) {
  const [connected, setConnected] = useState(false);
  const [devices, setDevices] = useState(initialDevices);
  const [events, setEvents] = useState(initialEvents);
  const [storage, setStorage] = useState(initialStorage);
  const [serverTime, setServerTime] = useState(initialServerTime);

  useEffect(() => {
    const source = new EventSource('/api/night-watch/stream');
    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    source.onmessage = (message: MessageEvent<string>) => {
      try {
        const data: NwStreamMessage = JSON.parse(message.data);
        setConnected(true);
        setDevices(data.devices);
        setStorage(data.storage);
        setServerTime(data.serverTime);
        setEvents((current) => mergeEvents(current, data.events));
      } catch {
        // Ignore a malformed tick; the next one replaces it.
      }
    };
    return () => source.close();
  }, []);

  const value = useMemo<NightWatchStreamValue>(
    () => ({
      connected,
      storage,
      serverTime,
      devices,
      events,
      patchEvent: (event) => setEvents((current) => mergeEvents(current, [event])),
    }),
    [connected, storage, serverTime, devices, events]
  );

  return (
    <NightWatchStreamContext.Provider value={value}>
      {children}
    </NightWatchStreamContext.Provider>
  );
}
