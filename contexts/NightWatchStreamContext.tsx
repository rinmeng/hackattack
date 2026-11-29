'use client';

import { createContext, useEffect, useMemo, useState } from 'react';

import { TRACE_WINDOW_MS } from '@/lib/night-watch/constants';
import type {
  NwDeviceLive,
  NwEventRow,
  NwLiveFrame,
  NwLiveMessage,
  NwStorageMode,
  NwStreamMessage,
  NwVacationStatus,
} from '@/lib/types';

export interface NightWatchStreamValue {
  connected: boolean;
  storage: NwStorageMode;
  serverTime: number;
  devices: NwDeviceLive[];
  events: NwEventRow[];
  /** Last 10 s of 100 ms frames per device id, relayed live from the sensors. */
  live: Record<string, NwLiveFrame[]>;
  /** Vacation mode, as of the last tick (null until the first one, if not passed in). */
  vacation: NwVacationStatus | null;
  /** Applies a vacation change made here before the next tick confirms it. */
  setVacation: (vacation: NwVacationStatus) => void;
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
  initialVacation?: NwVacationStatus | null;
  children: React.ReactNode;
}

/** One EventSource to /api/night-watch/stream for the whole dashboard. */
export function NightWatchStreamProvider({
  initialDevices,
  initialEvents,
  storage: initialStorage,
  serverTime: initialServerTime,
  initialVacation = null,
  children,
}: ProviderProps) {
  const [connected, setConnected] = useState(false);
  const [devices, setDevices] = useState(initialDevices);
  const [events, setEvents] = useState(initialEvents);
  const [storage, setStorage] = useState(initialStorage);
  const [serverTime, setServerTime] = useState(initialServerTime);
  const [vacation, setVacation] = useState(initialVacation);
  const [live, setLive] = useState<Record<string, NwLiveFrame[]>>({});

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
        setVacation(data.vacation);
        setEvents((current) => mergeEvents(current, data.events));
      } catch {
        // Ignore a malformed tick; the next one replaces it.
      }
    };
    return () => source.close();
  }, []);

  // Live frames, as they arrive (several times a second per sensor; not stored).
  useEffect(() => {
    const source = new EventSource('/api/night-watch/live');
    source.onmessage = (message: MessageEvent<string>) => {
      try {
        const data: NwLiveMessage = JSON.parse(message.data);
        if (data.frames.length === 0) return;
        const latest = data.frames[data.frames.length - 1].t;
        setLive((current) => ({
          ...current,
          [data.deviceId]: [...(current[data.deviceId] ?? []), ...data.frames].filter(
            (f) => latest - f.t <= TRACE_WINDOW_MS
          ),
        }));
      } catch {
        // Ignore a malformed batch.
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
      live,
      vacation,
      setVacation,
      patchEvent: (event) => setEvents((current) => mergeEvents(current, [event])),
    }),
    [connected, storage, serverTime, devices, events, live, vacation]
  );

  return (
    <NightWatchStreamContext.Provider value={value}>
      {children}
    </NightWatchStreamContext.Provider>
  );
}
