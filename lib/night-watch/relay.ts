import 'server-only';

import { EventEmitter } from 'node:events';

import type { NwLiveMessage } from '@/lib/types';

declare global {
  // One relay per server process, kept on globalThis so every route handler (and dev
  // reloads) share it.
  var __nightWatchRelay: EventEmitter | undefined;
}

function relay(): EventEmitter {
  if (!globalThis.__nightWatchRelay) {
    globalThis.__nightWatchRelay = new EventEmitter();
    // One listener per open dashboard tab.
    globalThis.__nightWatchRelay.setMaxListeners(100);
  }
  return globalThis.__nightWatchRelay;
}

/** Passes live frames to every connected dashboard. Nothing is stored. */
export function publishLive(message: NwLiveMessage): void {
  relay().emit('frames', message);
}

/** Subscribes to live frames; returns the unsubscribe function. */
export function subscribeLive(listener: (message: NwLiveMessage) => void): () => void {
  relay().on('frames', listener);
  return () => {
    relay().off('frames', listener);
  };
}
