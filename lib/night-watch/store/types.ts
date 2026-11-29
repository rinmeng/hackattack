import type {
  NwDeviceRow,
  NwDeviceStat,
  NwEventRow,
  NwHit,
  NwMinuteScore,
  NwReadingRow,
  NwStorageMode,
  TablesInsert,
  TablesUpdate,
} from '@/lib/types';

export interface EventQuery {
  /** ISO lower bound on ts (inclusive). */
  from?: string;
  /** ISO upper bound on ts (exclusive). */
  to?: string;
  deviceId?: string;
  limit?: number;
}

/**
 * Everything Night Watch reads or writes. Implemented by Supabase (admin client) and
 * by an in-memory store used when Supabase isn't configured.
 */
export interface NightWatchStore {
  readonly mode: NwStorageMode;

  upsertDevice(device: TablesInsert<'nw_devices'>): Promise<void>;
  listDevices(): Promise<NwDeviceRow[]>;
  /** Sets (or clears) where a device's background-noise scan starts. */
  setBaselineFrom(deviceId: string, from: string | null): Promise<void>;
  /** Sets (or clears, with null) the name chosen on the dashboard. Null if no device. */
  setDisplayName(deviceId: string, name: string | null): Promise<NwDeviceRow | null>;

  /** Upserts on (device_id, ts) so retried batches are idempotent. */
  insertReadings(rows: TablesInsert<'nw_readings'>[]): Promise<void>;
  latestReading(deviceId: string): Promise<NwReadingRow | null>;
  /** A device's readings since `from` (inclusive), oldest first, at most `limit`. */
  recentReadings(deviceId: string, from: string, limit: number): Promise<NwReadingRow[]>;
  /** Readings in [from, to), ordered by ts then device, one page at `offset`. */
  readingsPage(
    from: string,
    to: string,
    offset: number,
    limit: number
  ): Promise<NwReadingRow[]>;
  /** Seconds in [from, to] where z_motion (sonar) reached `z`. */
  hitsBetween(from: string, to: string, z: number): Promise<NwHit[]>;

  /** Median/MAD per feature for one device over [from, to) (the background scan). */
  deviceStats(deviceId: string, from: string, to: string): Promise<NwDeviceStat[]>;
  /** Per-device, per-minute maxima (24 h chart and coverage). */
  minuteScores(from: string, to: string): Promise<NwMinuteScore[]>;

  listEvents(query: EventQuery): Promise<NwEventRow[]>;
  insertEvent(event: TablesInsert<'nw_events'>): Promise<NwEventRow>;
  updateEvent(id: string, patch: TablesUpdate<'nw_events'>): Promise<NwEventRow | null>;
}
