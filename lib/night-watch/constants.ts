// Night Watch tuning knobs. Safe to import from client and server code.

import type { NwFeature } from '@/lib/types';

// ---------------------------------------------------------------------------
// Sensor (browser)
// ---------------------------------------------------------------------------

/** How often the sensor computes a feature frame. setInterval, not rAF (see README). */
export const FRAME_INTERVAL_MS = 100;
/** How often the sensor pushes its latest frames to the live relay (not stored). */
export const LIVE_POST_INTERVAL_MS = 200;
/** Velocity trace: seconds of history shown. */
export const TRACE_WINDOW_MS = 10_000;
/** Velocity trace: y range in m/s either side of zero. */
export const TRACE_RANGE_MPS = 1.5;
/** How often the sensor POSTs finished seconds to the ingest route. */
export const POST_INTERVAL_MS = 500;
/** Frames kept while the server is unreachable; older ones are dropped. */
export const OFFLINE_BUFFER_MS = 60_000;
/** First retry delay after a failed POST; doubles each failure. */
export const RETRY_BASE_MS = 1_000;
/** Longest delay between retries. */
export const RETRY_MAX_MS = 15_000;
/** FFT size for passive features (≈23 Hz bins at 48 kHz). */
export const PASSIVE_FFT_SIZE = 2048;
/** FFT size for sonar (≈11.7 Hz bins at 48 kHz) so small Doppler shifts span bins. */
export const SONAR_FFT_SIZE = 4096;
/** Passive band edges in Hz. */
export const BAND_LOW_HZ: readonly [number, number] = [50, 300];
export const BAND_MID_HZ: readonly [number, number] = [300, 2_000];
export const BAND_HIGH_HZ: readonly [number, number] = [2_000, 8_000];
/** Upper edge of the overall level measurement, kept below the sonar tone. */
export const LEVEL_MAX_HZ = 16_000;
/** Lowest dB value reported, so silence doesn't become -Infinity. */
export const DB_FLOOR = -120;
/** Sonar sweep range and step in Hz. */
export const SONAR_SWEEP_START_HZ = 18_000;
export const SONAR_SWEEP_END_HZ = 20_500;
export const SONAR_SWEEP_STEP_HZ = 250;
/** A tone must stand this far above the local noise floor to be usable. */
export const SONAR_MIN_SNR_DB = 20;
/** Time to let each sweep tone settle before measuring it. */
export const SONAR_SETTLE_MS = 250;
/** Output gain of the inaudible tone (0–1). */
export const SONAR_TONE_GAIN = 0.2;
/** Length of the "stay still" calibration that measures the tone's own bandwidth. */
export const SONAR_CALIBRATION_MS = 3_000;
/** Seconds counted down before that calibration, so you can step back from the device. */
export const SONAR_COUNTDOWN_S = 3;
/** Bins above this fraction of the peak count as part of the tone (SoundWave: 10%). */
export const SONAR_EDGE_RATIO = 0.1;
/** A second peak above this fraction of the peak extends the scan (SoundWave: 30%). */
export const SONAR_SECOND_PEAK_RATIO = 0.3;
/** How far past an edge to look for a second peak, in bins. */
export const SONAR_SECOND_PEAK_SEARCH_BINS = 6;
/** Never scan further than this many bins from the peak. */
export const SONAR_MAX_SCAN_BINS = 40;
/** Peak search radius around the expected tone bin. */
export const SONAR_PEAK_SEARCH_BINS = 3;
/** Sensor page sonar view: bins shown either side of the tone's peak. */
export const SONAR_SCOPE_BINS = 30;
/** How often the on-device sonar detector checks a frame. */
export const SONAR_TICK_MS = 20;
/** Speed of sound in m/s, for the Doppler readout: shift = 2 v f0 / c. */
export const SPEED_OF_SOUND = 343;

// ---------------------------------------------------------------------------
// Ingest and storage
// ---------------------------------------------------------------------------

/** Header that carries NIGHT_WATCH_INGEST_TOKEN. */
export const INGEST_TOKEN_HEADER = 'x-night-watch-token';
/** Largest batch accepted in one ingest request (simulator backfill). */
export const MAX_FRAMES_PER_REQUEST = 20_000;
/** Rows per database insert. */
export const INSERT_BATCH_SIZE = 1_000;
/** In-memory store: oldest readings are dropped past this count. */
export const MEMORY_MAX_READINGS = 2_000_000;
/** Page size when reading many rows (PostgREST caps responses at 1,000). */
export const PAGE_SIZE = 1_000;

// ---------------------------------------------------------------------------
// Detection
// ---------------------------------------------------------------------------

/** Features kept in the background-noise model. */
export const FEATURES: readonly NwFeature[] = ['rms_peak', 'band_mid', 'flux', 'motion'];
/** Features whose max z is the sound score. */
export const PASSIVE_FEATURES: readonly NwFeature[] = ['rms_peak', 'band_mid', 'flux'];
/** Makes MAD comparable to a standard deviation for normal data. */
export const MAD_SCALE = 1.4826;
/** Smallest MAD used when scoring, so a very quiet scan doesn't make everything a hit. */
export const MAD_FLOOR: Record<NwFeature, number> = {
  rms_peak: 1.5,
  band_mid: 1.5,
  flux: 0.02,
  // motion = sustained sonar checks per 100 ms (0 when still); z 4 ≈ 2 checks, i.e.
  // about 160 ms of noise-free motion.
  motion: 0.3,
};
/**
 * Background-noise scan at the start of each sensor session. Keep the room quiet;
 * restart the sensor to scan again.
 */
export const CALIBRATION_MS = 30_000;
/** Fewest scan seconds needed to trust the background noise. */
export const CALIBRATION_MIN_SECONDS = 20;
/**
 * Sonar motion z at or above this, against the scan, creates an event. Sound is scored
 * and shown but never triggers on its own.
 */
export const Z_THRESHOLD = 4;
/** Hits within this gap extend the same event instead of starting a new one. */
export const EVENT_MERGE_MS = 120_000;
/** Other sensors with a hit within this window are noted on the event. */
export const AGREEMENT_WINDOW_MS = 10_000;

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

/** A device seen within this long is online. */
export const ONLINE_TIMEOUT_MS = 15_000;
/**
 * A device that sends live frames (5 a second) is offline this long after the last
 * batch, so a dropped phone shows up fast. Devices without a live feed (the
 * simulator) fall back to ONLINE_TIMEOUT_MS.
 */
export const LIVE_ONLINE_TIMEOUT_MS = 3_000;
/** How often an armed sensor page checks in for start/stop commands. */
export const STANDBY_POLL_MS = 1_000;
/** An armed sensor that hasn't checked in for this long is no longer armed. */
export const STANDBY_TIMEOUT_MS = 4_000;
/** SSE push interval for device health and events. */
export const STREAM_TICK_MS = 1_000;
/** Live tab: seconds of stored readings streamed per device for its one-minute chart. */
export const LIVE_CHART_MS = 60_000;
/** Events newer than this (by ts) are sent on every SSE tick. */
export const STREAM_EVENTS_WINDOW_MS = 24 * 60 * 60_000;
/** Days of events the dashboard loads. */
export const DASHBOARD_DAYS = 14;
/** Only events this recent (by ts) trigger toasts, sounds and notifications. */
export const ALERT_FRESH_MS = 10 * 60_000;
/** A new alert toast answers "Yes, me" by itself after this long unless tapped. */
export const AUTO_CONFIRM_S = 3;
/** Vacation mode: after a call goes through, new events wait this long to call again. */
export const VACATION_CALL_COOLDOWN_MS = 2 * 60_000;
/** Vacation mode: minimum gap between manual test calls. */
export const VACATION_TEST_CALL_COOLDOWN_MS = 60_000;
/** Max Alfred/Llama turns on one vacation phone call. */
export const VOICE_MAX_TURNS = 12;
