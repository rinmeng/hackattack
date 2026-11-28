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

/** Features kept in baselines. */
export const FEATURES: readonly NwFeature[] = ['rms_peak', 'band_mid', 'flux', 'motion'];
/** Features whose max z is the passive score. */
export const PASSIVE_FEATURES: readonly NwFeature[] = ['rms_peak', 'band_mid', 'flux'];
/** Makes MAD comparable to a standard deviation for normal data. */
export const MAD_SCALE = 1.4826;
/** Smallest MAD used when scoring, so silent slots don't divide by ~0. */
export const MAD_FLOOR: Record<NwFeature, number> = {
  rms_peak: 1.5,
  band_mid: 1.5,
  flux: 0.02,
  motion: 1,
};
/**
 * How detection works:
 * - 'instant': no learning. Each sensor scans the background noise for
 *   CALIBRATION_MS after it starts, then any sound or motion clearly above that
 *   (z >= Z_THRESHOLD) becomes a "Was this you?" event. No arrival or entrance context.
 * - 'learned': per-hour-of-week baselines after COLD_START_NIGHTS nights, with dead
 *   slots, fusion tiers and arrival context.
 */
export const DETECTION_MODE: 'instant' | 'learned' = 'instant';
/** Instant mode: background-noise scan at the start of each sensor session. */
export const CALIBRATION_MS = 30_000;
/** Instant mode: fewest calibration seconds needed to trust the scan. */
export const CALIBRATION_MIN_SECONDS = 20;
/** z at or above this is a hit (activity worth an event). */
export const Z_THRESHOLD = 4;
/** Lower z that counts as activity when a hard rule covers the room and time. */
export const RULE_Z_THRESHOLD = 2.5;
/** A slot is "dead" when its median level is at or below this device quantile... */
export const DEAD_SLOT_QUANTILE = 0.25;
/** ...plus this tolerance in dB, so equally quiet night hours all count. */
export const DEAD_SLOT_MARGIN_DB = 1;
/** Nights of data before per-slot baselines replace device-wide stats. */
export const COLD_START_NIGHTS = 3;
/** Seconds of 00:00–05:59 data that make a night count. */
export const NIGHT_MIN_SECONDS = 600;
/** Hour of day (local) when a "night" ends, for counting nights. */
export const NIGHT_END_HOUR = 6;
/** A slot needs this many samples to be used; otherwise hour-of-day pooling is used. */
export const MIN_SLOT_SAMPLES = 300;
/** Hits within this gap extend the same event instead of starting a new one. */
export const EVENT_MERGE_MS = 120_000;
/** Within one event, the fusion rules are re-evaluated at most this often. */
export const FUSION_STEP_MS = 5_000;
/** Devices that hit within this window of each other agree. */
export const AGREEMENT_WINDOW_MS = 10_000;
/** Unanswered escalating notify events escalate after this long. */
export const ESCALATE_AFTER_MS = 5 * 60_000;
/** Seconds this close to an unconfirmed event never enter a baseline (matches SQL). */
export const EXCLUSION_WINDOW_MS = 5 * 60_000;
/** Interior activity needs entrance activity this recently to count as "entrance first". */
export const ENTRANCE_LOOKBACK_MS = 60_000;
/** Length of an arrival window (iOS Shortcuts "When I arrive home"). */
export const ARRIVAL_WINDOW_MS = 15 * 60_000;
/** Length of a "coming home late" window. */
export const LATE_WINDOW_MS = 6 * 60 * 60_000;
/**
 * Incremental baseline step size (fraction of the error). A slot sees 3,600 seconds a
 * week, so 0.0001 is a memory of roughly three weeks.
 */
export const INCREMENTAL_ALPHA = 0.0001;
/** Largest change one sample can make to a median or MAD. */
export const INCREMENTAL_DELTA: Record<NwFeature, number> = {
  rms_peak: 0.01,
  band_mid: 0.01,
  flux: 0.0001,
  motion: 0.002,
};
/** Drift: a slot's last-7-day median this many scaled MADs away from its baseline. */
export const DRIFT_MARGIN_MADS = 4;
/** Drift lookback in days. */
export const DRIFT_LOOKBACK_DAYS = 7;
/** Server-side caches (device stats, nights) live this long. */
export const CACHE_TTL_MS = 60_000;

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

/** A device seen within this long is online. */
export const ONLINE_TIMEOUT_MS = 15_000;
/** SSE push interval. */
export const STREAM_TICK_MS = 1_000;
/** Live tab: seconds of readings streamed per device for its rolling chart. */
export const LIVE_CHART_MS = 60_000;
/** Events newer than this (by ts) are sent on every SSE tick. */
export const STREAM_EVENTS_WINDOW_MS = 24 * 60 * 60_000;
/** Days of history the dashboard loads. */
export const DASHBOARD_DAYS = 14;
/** Escalation alarms repeat this often until answered. */
export const ESCALATION_REPEAT_MS = 10_000;
/** Only events this recent (by ts) trigger sounds and notifications. */
export const ALERT_FRESH_MS = 10 * 60_000;
/** z thresholds swept for the ROC curve. */
export const ROC_THRESHOLDS: readonly number[] = [
  0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 15, 20, 40,
];
