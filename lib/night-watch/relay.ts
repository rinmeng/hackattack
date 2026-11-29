import 'server-only';

import { EventEmitter } from 'node:events';

import type { NwLiveMessage, NwSensorCommand } from '@/lib/types';

import { STANDBY_TIMEOUT_MS } from './constants';

declare global {
  // One relay per server process, kept on globalThis so every route handler (and dev
  // reloads) share it.
  var __nightWatchRelay: EventEmitter | undefined;
  // Per device: when its last live batch arrived, and when it said goodbye.
  var __nightWatchLiveSeen: Map<string, number> | undefined;
  var __nightWatchGoneAt: Map<string, number> | undefined;
  // Armed sensor pages: when each last checked in, and commands waiting for them.
  var __nightWatchStandby: Map<string, number> | undefined;
  var __nightWatchCommands: Map<string, NwSensorCommand> | undefined;
}

function standby(): Map<string, number> {
  globalThis.__nightWatchStandby ??= new Map();
  return globalThis.__nightWatchStandby;
}

function commands(): Map<string, NwSensorCommand> {
  globalThis.__nightWatchCommands ??= new Map();
  return globalThis.__nightWatchCommands;
}

/**
 * An armed sensor page checking in. Returns the command waiting for it, if any, and
 * clears it, so each command runs once.
 */
export function checkIn(deviceId: string): NwSensorCommand | null {
  standby().set(deviceId, Date.now());
  const command = commands().get(deviceId) ?? null;
  commands().delete(deviceId);
  return command;
}

/** True while the device's sensor page is armed and checking in. */
export function isArmed(deviceId: string): boolean {
  const at = standby().get(deviceId);
  return at !== undefined && Date.now() - at <= STANDBY_TIMEOUT_MS;
}

/** Queues a start or stop for an armed sensor; false if it isn't armed. */
export function queueCommand(deviceId: string, command: NwSensorCommand): boolean {
  if (!isArmed(deviceId)) return false;
  commands().set(deviceId, command);
  return true;
}

function liveSeen(): Map<string, number> {
  globalThis.__nightWatchLiveSeen ??= new Map();
  return globalThis.__nightWatchLiveSeen;
}

function goneAt(): Map<string, number> {
  globalThis.__nightWatchGoneAt ??= new Map();
  return globalThis.__nightWatchGoneAt;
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
  liveSeen().set(message.deviceId, Date.now());
  goneAt().delete(message.deviceId);
  relay().emit('frames', message);
}

/** A sensor stopped or closed its page: show it offline now, not after a timeout. */
export function markGone(deviceId: string): void {
  goneAt().set(deviceId, Date.now());
}

/** When the device's last live batch arrived, whether it has said goodbye since. */
export function liveStatus(deviceId: string): { lastLive: number | null; gone: boolean } {
  return {
    lastLive: liveSeen().get(deviceId) ?? null,
    gone: goneAt().has(deviceId),
  };
}

/** Subscribes to live frames; returns the unsubscribe function. */
export function subscribeLive(listener: (message: NwLiveMessage) => void): () => void {
  relay().on('frames', listener);
  return () => {
    relay().off('frames', listener);
  };
}
