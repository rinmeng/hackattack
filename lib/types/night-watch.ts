import type { Tables } from './database';

/** Row types for the Night Watch tables (generated; see lib/types/database.ts). */
export type NwDeviceRow = Tables<'nw_devices'>;
export type NwReadingRow = Tables<'nw_readings'>;
export type NwBaselineRow = Tables<'nw_baselines'>;
export type NwEventRow = Tables<'nw_events'>;
export type NwRuleRow = Tables<'nw_rules'>;
export type NwContextRow = Tables<'nw_context'>;
export type NwLabelRow = Tables<'nw_labels'>;
export type NwWalkTestRow = Tables<'nw_walk_tests'>;

export type NwRole = 'entrance' | 'interior';
export type NwMode = 'sonar' | 'passive';
export type NwTier = 'log' | 'notify' | 'escalate';
export type NwEventStatus =
  'pending' | 'confirmed_me' | 'denied' | 'escalated' | 'auto_logged';
export type NwFeature = 'rms_peak' | 'band_mid' | 'flux' | 'motion';
export type NwSensorKind = 'passive' | 'sonar' | 'fused';
export type NwStorageMode = 'supabase' | 'memory';

/** One 100 ms feature frame computed on the sensor device. Numbers only, never audio. */
export interface NwFrame {
  /** Epoch milliseconds when the frame was computed. */
  t: number;
  /** Overall level in dBFS. */
  rms: number;
  /** Band energies in dB: 50–300 Hz, 300–2,000 Hz, 2,000–8,000 Hz. */
  low: number;
  mid: number;
  high: number;
  /** Normalized spectral flux (0 = unchanged spectrum). */
  flux: number;
  /** Sonar Doppler score: shifted bins beyond the still calibration. 0 when passive. */
  motion: number;
  /** Signed Doppler velocity in m/s, positive = toward the sensor. 0 when passive. */
  velocity?: number;
}

export type NwCapabilities = {
  sonar: boolean;
  toneHz: number | null;
  snrDb: number | null;
  sampleRate: number;
  /** Why sonar is off, when it is. */
  reason: string | null;
  /** True when the browser honoured echoCancellation/noiseSuppression/AGC = false. */
  processingOff: boolean;
};

export type NwHealth = {
  framesSent: number;
  droppedBatches: number;
  droppedFrames: number;
  /** Epoch ms when the sensor started. */
  startedAt: number;
  wakeLock: boolean;
};

export interface NwDeviceInfo {
  id: string;
  name: string;
  room: string;
  role: NwRole;
  capabilities?: NwCapabilities;
  health?: NwHealth;
}

/** Body of POST /api/night-watch/ingest. */
export interface NwIngestPayload {
  device: NwDeviceInfo;
  mode: NwMode;
  simulated?: boolean;
  frames: NwFrame[];
}

export interface NwIngestResult {
  ok: true;
  seconds: number;
  events: number;
}

/** Median/MAD for one feature, optionally for one hour-of-week slot. */
export interface NwStat {
  median: number;
  mad: number;
  n: number;
}

export interface NwSlotStat extends NwStat {
  feature: NwFeature;
  hour_of_week: number;
}

export interface NwDeviceStat extends NwStat {
  feature: NwFeature;
}

export interface NwDeviceNights {
  device_id: string;
  nights: number;
}

export interface NwMinuteScore {
  device_id: string;
  /** Epoch ms of the minute start. */
  minute: number;
  z_passive: number;
  z_motion: number;
  rms_peak: number;
  motion: number;
}

export interface NwHit {
  device_id: string;
  ts: string;
}

/** One second of a device's readings, trimmed for the live chart. */
export interface NwLivePoint {
  /** Epoch ms. */
  t: number;
  rms: number;
  motion: number;
  velocity: number;
  /** max(z sound, z motion) at ingest. */
  z: number;
}

/** One 100 ms frame relayed live to the dashboard (not stored). */
export interface NwLiveFrame {
  t: number;
  rms: number;
  motion: number;
  velocity: number;
}

/** A batch of live frames from one device, as sent over /api/night-watch/live. */
export interface NwLiveMessage {
  deviceId: string;
  frames: NwLiveFrame[];
}

/** A device as the dashboard shows it. */
export interface NwDeviceLive {
  device: NwDeviceRow;
  role: NwRole;
  capabilities: NwCapabilities | null;
  health: NwHealth | null;
  latest: NwReadingRow | null;
  /** Last LIVE_CHART_MS of readings, oldest first (for the Live tab chart). */
  recent: NwLivePoint[];
  online: boolean;
  active: boolean;
  nights: number;
}

/** One Server-Sent Events message from /api/night-watch/stream. */
export interface NwStreamMessage {
  serverTime: number;
  storage: NwStorageMode;
  devices: NwDeviceLive[];
  events: NwEventRow[];
}

export interface NwDriftItem {
  device_id: string;
  hour_of_week: number;
  feature: NwFeature;
  baselineMedian: number;
  recentMedian: number;
  recentMad: number;
  n: number;
}

export interface NwRocPoint {
  threshold: number;
  tpr: number;
  fpr: number;
}

export interface NwConfusion {
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  precision: number;
  recall: number;
}

export interface NwFusionRow {
  sensor: string;
  precision: number;
  recall: number;
  f1: number;
}

export interface NwPoisoningResult {
  /** Night 4, minutes after 03:00: max z per minute for both baselines. */
  series: { minute: number; naive: number; safe: number }[];
  naiveDetected: boolean;
  safeDetected: boolean;
  naiveMaxZ: number;
  safeMaxZ: number;
  threshold: number;
}

export interface NwWeeklyAlerts {
  week: string;
  raw: number;
  afterContext: number;
  afterConfirmations: number;
}

export interface NwWalkSeries {
  distance: number;
  passive: number | null;
  sonar: number | null;
  fused: number | null;
}

export interface NwHeatmapRow {
  device_id: string;
  room: string;
  /** 168 values (hour of week), rms_peak median in dB, null when unknown. */
  medians: (number | null)[];
  dead: boolean[];
  /** Events per hour-of-week slot. */
  events: number[];
  nights: number;
}

export interface NwActivityPoint {
  /** Epoch ms of the bucket start. */
  t: number;
  [deviceId: string]: number;
}

export interface NwCoverage {
  device_id: string;
  room: string;
  /** Share of the last 24 h with readings, 0–100. */
  coverage: number;
}

export interface NwEvaluation {
  labelCount: number;
  minutes: number;
  confusion: NwConfusion;
  roc: NwRocPoint[];
  operatingPoint: NwRocPoint | null;
  fusion: NwFusionRow[];
  weekly: NwWeeklyAlerts[];
  walk: NwWalkSeries[];
}

/**
 * Live view of the sonar tone for the sensor page only (never sent). dB values for
 * SONAR_SCOPE_BINS bins either side of the tone's peak.
 */
export interface NwSonarScope {
  db: number[];
  /** Index of the peak within `db`. */
  center: number;
  /** Current spread in bins either side of the peak. */
  left: number;
  right: number;
  /** Spread measured during the still calibration. */
  calLeft: number;
  calRight: number;
  hzPerBin: number;
  toneHz: number;
}
