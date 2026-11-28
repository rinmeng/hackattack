import type {
  NwBaselineRow,
  NwContextRow,
  NwDeviceNights,
  NwDeviceRow,
  NwDeviceStat,
  NwEventRow,
  NwHit,
  NwLabelRow,
  NwMinuteScore,
  NwReadingRow,
  NwRuleRow,
  NwSlotStat,
  NwStorageMode,
  NwWalkTestRow,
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
  updateDevice(id: string, patch: TablesUpdate<'nw_devices'>): Promise<void>;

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
  /** Seconds in [from, to] where z_passive or z_motion reached `z`. */
  hitsBetween(from: string, to: string, z: number): Promise<NwHit[]>;

  slotStats(
    deviceId: string,
    tz: string,
    from: string,
    to: string,
    excludeEvents: boolean
  ): Promise<NwSlotStat[]>;
  deviceStats(deviceId: string, from: string, to: string): Promise<NwDeviceStat[]>;
  deviceNights(tz: string, minSeconds: number): Promise<NwDeviceNights[]>;
  minuteScores(from: string, to: string): Promise<NwMinuteScore[]>;

  getBaselines(deviceId?: string): Promise<NwBaselineRow[]>;
  upsertBaselines(rows: TablesInsert<'nw_baselines'>[]): Promise<void>;

  listEvents(query: EventQuery): Promise<NwEventRow[]>;
  getEvent(id: string): Promise<NwEventRow | null>;
  insertEvent(event: TablesInsert<'nw_events'>): Promise<NwEventRow>;
  updateEvent(id: string, patch: TablesUpdate<'nw_events'>): Promise<NwEventRow | null>;
  /** Escalates pending escalating notify events created before `before`. */
  escalateStale(before: string): Promise<NwEventRow[]>;

  listRules(): Promise<NwRuleRow[]>;
  insertRule(rule: TablesInsert<'nw_rules'>): Promise<void>;
  updateRule(id: string, patch: TablesUpdate<'nw_rules'>): Promise<void>;
  deleteRule(id: string): Promise<void>;

  /** Context windows overlapping [from, to]. */
  listContext(from: string, to: string): Promise<NwContextRow[]>;
  insertContext(row: TablesInsert<'nw_context'>): Promise<void>;

  listLabels(from: string, to: string): Promise<NwLabelRow[]>;
  insertLabels(rows: TablesInsert<'nw_labels'>[]): Promise<void>;

  listWalkTests(): Promise<NwWalkTestRow[]>;
  insertWalkTest(row: TablesInsert<'nw_walk_tests'>): Promise<void>;
}
