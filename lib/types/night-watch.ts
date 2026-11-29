import type { Tables } from './database';

/** Row types for the Night Watch tables (generated; see lib/types/database.ts). */
export type NwDeviceRow = Tables<'nw_devices'>;
export type NwReadingRow = Tables<'nw_readings'>;
export type NwEventRow = Tables<'nw_events'>;

export type NwRole = 'entrance' | 'interior';
export type NwMode = 'sonar' | 'passive';
export type NwFeature = 'rms_peak' | 'band_mid' | 'flux' | 'motion';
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
  /** Sonar checks dropped as broadband noise (clap, talk) during this frame. */
  noise?: number;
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

export interface NwDeviceStat extends NwStat {
  feature: NwFeature;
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
  /** Sonar motion z at ingest (the alert score). */
  z: number;
  /** Sonar checks dropped as noise that second. */
  noise: number;
}

/** One 100 ms frame relayed live to the dashboard (not stored). */
export interface NwLiveFrame {
  t: number;
  rms: number;
  motion: number;
  velocity: number;
  /** Sonar checks dropped as noise in this frame (absent from older sensors). */
  noise?: number;
  /** The sonar tone's spectrum this frame (sonar sensors only), for the ridgeline. */
  scope?: NwSonarScope;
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
  /** Its sensor page is open and armed, so the main brain can start or stop it. */
  armed: boolean;
}

/** What the main brain can tell an armed sensor page to do. */
export type NwSensorCommand = 'start' | 'stop';

/**
 * Vacation mode: nobody is expected home, so new motion phones the alert number
 * (through Twilio) instead of asking "Was this you?".
 */
export interface NwVacationStatus {
  on: boolean;
  /** Epoch ms when it was turned on. */
  since: number | null;
  /** All the Twilio env vars are set. */
  callsConfigured: boolean;
  /** Twilio env vars that are still empty. */
  missingEnv: string[];
  lastCall: { at: number; ok: boolean; error: string | null } | null;
}

/** One Server-Sent Events message from /api/night-watch/stream. */
export interface NwStreamMessage {
  serverTime: number;
  storage: NwStorageMode;
  vacation: NwVacationStatus;
  devices: NwDeviceLive[];
  events: NwEventRow[];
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

/**
 * Live view of the sonar tone: dB values for SONAR_SCOPE_BINS bins either side of the
 * tone's peak. Relayed with live frames to the main brain view, never stored.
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

/** Sound the dashboard plays when a new alert arrives. */
export type NwAlertSound = 'beep' | 'ding' | 'chime' | 'alarm' | 'siren';
