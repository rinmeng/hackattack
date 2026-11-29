// Browser sensor engine. Created from a click handler (it starts an AudioContext), never
// at module level or during render. Computes numbers locally; never records or sends
// audio.

import type {
  NwCapabilities,
  NwFrame,
  NwIngestPayload,
  NwMode,
  NwRole,
  NwLiveFrame,
  NwSonarScope,
} from '@/lib/types';

import {
  FRAME_INTERVAL_MS,
  INGEST_TOKEN_HEADER,
  LIVE_POST_INTERVAL_MS,
  OFFLINE_BUFFER_MS,
  PASSIVE_FFT_SIZE,
  POST_INTERVAL_MS,
  RETRY_BASE_MS,
  RETRY_MAX_MS,
  SONAR_CALIBRATION_MS,
  SONAR_COUNTDOWN_S,
  SONAR_FFT_SIZE,
  SONAR_MIN_SNR_DB,
  SONAR_SCOPE_BINS,
  SONAR_SETTLE_MS,
  SONAR_SWEEP_END_HZ,
  SONAR_SWEEP_START_HZ,
  SONAR_SWEEP_STEP_HZ,
  SONAR_TICK_MS,
  SONAR_TONE_GAIN,
  TRACE_WINDOW_MS,
} from '../constants';
import { median, round } from '../stats';
import { SonarDetector, sampleSonar, type SonarSample } from './detector';
import { passiveFeatures } from './features';
import { binOf, spectrumAround, toneBandwidth, toneSnr, type Bandwidth } from './sonar';

export type SensorStatus =
  'idle' | 'starting' | 'sweeping' | 'calibrating' | 'running' | 'stopped' | 'error';

export interface SensorConfig {
  id: string;
  name: string;
  room: string;
  role: NwRole;
  token: string;
  passiveOnly: boolean;
}

export interface SensorState {
  status: SensorStatus;
  mode: NwMode;
  capabilities: NwCapabilities | null;
  sampleRate: number | null;
  sweep: { hz: number; snrDb: number }[];
  lastFrame: NwFrame | null;
  lastPayload: string | null;
  framesSent: number;
  batchesSent: number;
  buffered: number;
  droppedBatches: number;
  droppedFrames: number;
  lastError: string | null;
  lastOkAt: number | null;
  /** Epoch ms this sensor session started (instant mode scans the noise from here). */
  startedAt: number | null;
  /** Live sonar view (local only, never sent). Null when not running sonar. */
  scope: NwSonarScope | null;
  /** When the server reported a new event for this sensor (epoch ms, newest last). */
  alertTimes: number[];
  /** Last TRACE_WINDOW_MS of frames for the live trace (local only). */
  history: NwLiveFrame[];
  /** End of the current background scan, as the server reports it (also after a rescan). */
  scanUntil: number | null;
  /** Detector readout for the last 100 ms (local only): strongest echo z, guard z, run. */
  echo: { z: number; guardZ: number; calibrating: boolean } | null;
  /** Seconds left before the still baseline starts recording, or null. */
  countdown: number | null;
  wakeLock: boolean;
  serverDevice: { name: string; room: string; role: string } | null;
}

export const INITIAL_SENSOR_STATE: SensorState = {
  status: 'idle',
  mode: 'passive',
  capabilities: null,
  sampleRate: null,
  sweep: [],
  lastFrame: null,
  lastPayload: null,
  framesSent: 0,
  batchesSent: 0,
  buffered: 0,
  droppedBatches: 0,
  droppedFrames: 0,
  lastError: null,
  lastOkAt: null,
  startedAt: null,
  scope: null,
  alertTimes: [],
  history: [],
  scanUntil: null,
  echo: null,
  countdown: null,
  wakeLock: false,
  serverDevice: null,
};

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const parseServerDevice = (value: unknown): SensorState['serverDevice'] => {
  if (typeof value !== 'object' || value === null) return null;
  const name = Reflect.get(value, 'name');
  const room = Reflect.get(value, 'room');
  const role = Reflect.get(value, 'role');
  return typeof name === 'string' && typeof room === 'string' && typeof role === 'string'
    ? { name, room, role }
    : null;
};

export class SensorEngine {
  private state: SensorState = { ...INITIAL_SENSOR_STATE };
  private config: SensorConfig | null = null;
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private passive: AnalyserNode | null = null;
  private sonar: AnalyserNode | null = null;
  private osc: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private wakeLock: WakeLockSentinel | null = null;
  private frameTimer: ReturnType<typeof setInterval> | null = null;
  private postTimer: ReturnType<typeof setInterval> | null = null;
  private prevMag: Float32Array | null = null;
  private passiveBuf: Float32Array<ArrayBuffer> | null = null;
  private sonarBuf: Float32Array<ArrayBuffer> | null = null;
  private toneHz: number | null = null;
  private calibration: Bandwidth = { left: 0, right: 0, leftFrac: 0, rightFrac: 0 };
  private calibrating = false;
  private detector: SonarDetector | null = null;
  private sonarTimer: ReturnType<typeof setInterval> | null = null;
  /** Gated sonar results since the last 100 ms frame. */
  private acc = { moving: 0, noise: 0, velocity: 0, z: 0, guardZ: 0 };
  private frames: NwFrame[] = [];
  private liveQueue: NwLiveFrame[] = [];
  private liveTimer: ReturnType<typeof setInterval> | null = null;
  private livePosting = false;
  private posting = false;
  private failures = 0;
  private nextAttemptAt = 0;
  private startedAt = 0;
  private stopped = false;

  constructor(private readonly onState: (state: SensorState) => void) {}

  private emit(patch: Partial<SensorState>) {
    this.state = { ...this.state, ...patch };
    this.onState(this.state);
  }

  /** False when the page lent us its AudioContext: leave it open on stop. */
  private ownsCtx = true;

  /**
   * Starts sensing. Pass the page's AudioContext (created from a tap, see
   * `SensorClient`) to start without a new tap, e.g. when the main brain says start.
   */
  async start(config: SensorConfig, audio?: AudioContext): Promise<void> {
    this.config = config;
    this.stopped = false;
    this.startedAt = Date.now();
    this.emit({ ...INITIAL_SENSOR_STATE, status: 'starting', startedAt: this.startedAt });
    try {
      if (typeof AudioContext === 'undefined') {
        throw new Error('This browser has no Web Audio support.');
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          'Microphone access needs HTTPS (or localhost). Open this page over https://.'
        );
      }
      // Must be created from a tap so the browser lets audio run; a context made
      // earlier from a tap (Arm, or a previous Start) works without a new one.
      this.ownsCtx = !audio;
      this.ctx = audio ?? new AudioContext();
      // resume() can wait forever when the browser wants a tap, so don't wait long.
      await Promise.race([this.ctx.resume(), sleep(2000)]);
      if (this.ctx.state !== 'running') {
        throw new Error(
          'The browser blocked sound until someone taps this page. Tap Start (or Arm) on this device once.'
        );
      }
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
      });
      const settings = this.stream.getAudioTracks()[0]?.getSettings() ?? {};
      const processingOff =
        settings.echoCancellation !== true &&
        settings.noiseSuppression !== true &&
        settings.autoGainControl !== true;

      const source = this.ctx.createMediaStreamSource(this.stream);
      this.passive = this.ctx.createAnalyser();
      this.passive.fftSize = PASSIVE_FFT_SIZE;
      this.passive.smoothingTimeConstant = 0;
      this.sonar = this.ctx.createAnalyser();
      this.sonar.fftSize = SONAR_FFT_SIZE;
      this.sonar.smoothingTimeConstant = 0;
      source.connect(this.passive);
      source.connect(this.sonar);
      this.passiveBuf = new Float32Array(this.passive.frequencyBinCount);
      this.sonarBuf = new Float32Array(this.sonar.frequencyBinCount);

      const sampleRate = this.ctx.sampleRate;
      this.emit({
        sampleRate,
        capabilities: {
          sonar: false,
          toneHz: null,
          snrDb: null,
          sampleRate,
          reason: config.passiveOnly ? 'Passive only (pets) is on.' : null,
          processingOff,
        },
      });

      await this.requestWakeLock();
      document.addEventListener('visibilitychange', this.onVisibility);
      window.addEventListener('pagehide', this.onPageHide);

      // Give whoever tapped Start time to step back before anything records:
      // both the server's background scan and the sonar baseline.
      await this.countdown();
      if (this.stopped) return;
      // The session (and the server's scan) starts now, not at the tap.
      this.startedAt = Date.now();
      this.emit({ startedAt: this.startedAt });

      // Frames start now; sonar joins after the sweep and calibration.
      this.frameTimer = setInterval(() => this.tick(), FRAME_INTERVAL_MS);
      this.postTimer = setInterval(() => void this.flush(), POST_INTERVAL_MS);
      this.liveTimer = setInterval(() => void this.pushLive(), LIVE_POST_INTERVAL_MS);

      if (!config.passiveOnly) await this.enableSonar();
      if (!this.stopped) this.emit({ status: 'running' });
    } catch (error) {
      this.emit({
        status: 'error',
        lastError: error instanceof Error ? error.message : 'Could not start the sensor.',
      });
      this.teardown();
    }
  }

  /** Counts SONAR_COUNTDOWN_S seconds down in state.countdown, then clears it. */
  private async countdown(): Promise<void> {
    for (let n = SONAR_COUNTDOWN_S; n > 0 && !this.stopped; n--) {
      this.emit({ countdown: n });
      await sleep(1000);
    }
    if (!this.stopped) this.emit({ countdown: null });
  }

  stop(): void {
    this.stopped = true;
    this.teardown();
    this.emit({ status: 'stopped', wakeLock: false, countdown: null });
  }

  async setPassiveOnly(passiveOnly: boolean): Promise<void> {
    if (!this.config) return;
    this.config = { ...this.config, passiveOnly };
    if (!this.ctx) return;
    if (passiveOnly) {
      this.stopTone();
      this.emit({
        mode: 'passive',
        capabilities: this.state.capabilities
          ? { ...this.state.capabilities, reason: 'Passive only (pets) is on.' }
          : null,
      });
    } else {
      await this.countdown();
      if (this.stopped) return;
      await this.enableSonar();
      if (!this.stopped) this.emit({ status: 'running' });
    }
  }

  // -------------------------------------------------------------------------
  // Sonar
  // -------------------------------------------------------------------------

  private startTone(hz: number) {
    if (!this.ctx) return;
    if (!this.osc) {
      this.osc = this.ctx.createOscillator();
      this.gain = this.ctx.createGain();
      this.gain.gain.value = SONAR_TONE_GAIN;
      this.osc.connect(this.gain);
      this.gain.connect(this.ctx.destination);
      this.osc.start();
    }
    this.osc.frequency.setValueAtTime(hz, this.ctx.currentTime);
  }

  private stopTone() {
    try {
      this.osc?.stop();
    } catch {
      // Already stopped.
    }
    this.osc?.disconnect();
    this.gain?.disconnect();
    this.osc = null;
    this.gain = null;
    this.toneHz = null;
  }

  private readSonar(): Float32Array<ArrayBuffer> | null {
    if (!this.sonar || !this.sonarBuf) return null;
    this.sonar.getFloatFrequencyData(this.sonarBuf);
    return this.sonarBuf;
  }

  /**
   * Capability check: sweep 18–20.5 kHz in 250 Hz steps and keep the tone with the best
   * peak SNR, if it reaches 20 dB. Safari and iOS filter these frequencies out, so they
   * fail here at runtime and fall back to passive listening.
   */
  private async enableSonar() {
    const ctx = this.ctx;
    const caps = this.state.capabilities;
    if (!ctx || !caps) return;
    const nyquist = ctx.sampleRate / 2;
    if (nyquist <= SONAR_SWEEP_END_HZ) {
      this.emit({
        mode: 'passive',
        capabilities: {
          ...caps,
          sonar: false,
          reason: `Sample rate ${ctx.sampleRate} Hz is too low for an ${SONAR_SWEEP_START_HZ / 1000}–${SONAR_SWEEP_END_HZ / 1000} kHz tone.`,
        },
      });
      return;
    }

    this.emit({ status: 'sweeping', sweep: [] });
    const results: { hz: number; snrDb: number }[] = [];
    for (
      let hz = SONAR_SWEEP_START_HZ;
      hz <= SONAR_SWEEP_END_HZ;
      hz += SONAR_SWEEP_STEP_HZ
    ) {
      if (this.stopped) return;
      this.startTone(hz);
      await sleep(SONAR_SETTLE_MS);
      const reads: number[] = [];
      for (let i = 0; i < 3; i++) {
        const buf = this.readSonar();
        if (buf)
          reads.push(toneSnr(buf, binOf(hz, ctx.sampleRate, SONAR_FFT_SIZE)).snrDb);
        await sleep(50);
      }
      results.push({ hz, snrDb: round(median(reads), 1) });
      this.emit({ sweep: [...results] });
    }

    const best = results.reduce<{ hz: number; snrDb: number } | null>(
      (a, b) => (!a || b.snrDb > a.snrDb ? b : a),
      null
    );
    if (!best || best.snrDb < SONAR_MIN_SNR_DB) {
      this.stopTone();
      const why = caps.processingOff
        ? 'the browser or microphone filters out high frequencies (Safari and every iOS browser do)'
        : 'the browser kept echo cancellation / noise suppression on, which removes the tone';
      this.emit({
        mode: 'passive',
        capabilities: {
          ...caps,
          sonar: false,
          snrDb: best?.snrDb ?? null,
          reason: `No tone from 18 to 20.5 kHz came back at least ${SONAR_MIN_SNR_DB} dB above noise (best ${best?.snrDb ?? 0} dB): ${why}. Running passive only.`,
        },
      });
      return;
    }

    // Still calibration: measure the tone's own bandwidth for 3 s.
    this.startTone(best.hz);
    this.toneHz = best.hz;
    this.calibrating = true;
    this.emit({ status: 'calibrating' });
    const lefts: number[] = [];
    const rights: number[] = [];
    const leftFracs: number[] = [];
    const rightFracs: number[] = [];
    const samples: SonarSample[] = [];
    const until = Date.now() + SONAR_CALIBRATION_MS;
    while (Date.now() < until && !this.stopped) {
      const buf = this.readSonar();
      if (buf) {
        samples.push(sampleSonar(buf, best.hz, ctx.sampleRate, SONAR_FFT_SIZE));
        const bw = toneBandwidth(buf, binOf(best.hz, ctx.sampleRate, SONAR_FFT_SIZE));
        lefts.push(bw.left);
        rights.push(bw.right);
        leftFracs.push(bw.leftFrac);
        rightFracs.push(bw.rightFrac);
      }
      await sleep(SONAR_TICK_MS);
    }
    this.calibration = {
      left: median(lefts),
      right: median(rights),
      leftFrac: median(leftFracs),
      rightFrac: median(rightFracs),
    };
    this.detector = new SonarDetector(best.hz, ctx.sampleRate / SONAR_FFT_SIZE);
    this.detector.calibrate(samples, Date.now());
    this.acc = { moving: 0, noise: 0, velocity: 0, z: 0, guardZ: 0 };
    if (this.sonarTimer) clearInterval(this.sonarTimer);
    this.sonarTimer = setInterval(() => this.sonarTick(), SONAR_TICK_MS);
    this.calibrating = false;
    this.emit({
      mode: 'sonar',
      capabilities: {
        ...caps,
        sonar: true,
        toneHz: best.hz,
        snrDb: best.snrDb,
        reason: null,
      },
    });
  }

  // -------------------------------------------------------------------------
  // Frames and posting
  // -------------------------------------------------------------------------

  /** Runs the gated detector every SONAR_TICK_MS (several times per 100 ms frame). */
  private sonarTick() {
    const ctx = this.ctx;
    if (!ctx || !this.detector || this.toneHz === null || this.calibrating) return;
    if (this.state.mode !== 'sonar') return;
    const buf = this.readSonar();
    if (!buf) return;
    const r = this.detector.process(
      sampleSonar(buf, this.toneHz, ctx.sampleRate, SONAR_FFT_SIZE),
      Date.now()
    );
    if (r.moving) this.acc.moving++;
    if (r.noise) this.acc.noise++;
    this.acc.z = Math.max(this.acc.z, r.z);
    this.acc.guardZ = Math.max(this.acc.guardZ, r.guardZ);
    if (Math.abs(r.velocity) > Math.abs(this.acc.velocity))
      this.acc.velocity = r.velocity;
  }

  private tick() {
    const ctx = this.ctx;
    if (!ctx || !this.passive || !this.passiveBuf) return;
    this.passive.getFloatFrequencyData(this.passiveBuf);
    const { features, mag } = passiveFeatures(
      this.passiveBuf,
      this.prevMag,
      ctx.sampleRate,
      PASSIVE_FFT_SIZE
    );
    this.prevMag = mag;

    let motion = 0;
    let velocity = 0;
    let noise = 0;
    let echo: SensorState['echo'] = null;
    let scope: NwSonarScope | null = null;
    if (this.toneHz !== null && !this.calibrating && this.state.mode === 'sonar') {
      const buf = this.readSonar();
      if (buf) {
        const toneBin = binOf(this.toneHz, ctx.sampleRate, SONAR_FFT_SIZE);
        const bw = toneBandwidth(buf, toneBin);
        // Motion = sustained, gated frames from the detector since the last frame
        // (noise frames never count); velocity = its strongest echo-energy reading.
        motion = this.acc.moving;
        velocity = this.acc.velocity;
        noise = this.acc.noise;
        echo = {
          z: this.acc.z,
          guardZ: this.acc.guardZ,
          calibrating: this.detector?.calibrating ?? false,
        };
        this.acc = { moving: 0, noise: 0, velocity: 0, z: 0, guardZ: 0 };
        const { db, center } = spectrumAround(buf, toneBin, SONAR_SCOPE_BINS);
        scope = {
          db,
          center,
          left: bw.left,
          right: bw.right,
          calLeft: this.calibration.left,
          calRight: this.calibration.right,
          hzPerBin: ctx.sampleRate / SONAR_FFT_SIZE,
          toneHz: this.toneHz,
        };
      }
    }

    const frame: NwFrame = {
      t: Date.now(),
      rms: round(features.rms, 2),
      low: round(features.low, 2),
      mid: round(features.mid, 2),
      high: round(features.high, 2),
      flux: round(features.flux, 4),
      motion: round(motion, 1),
      velocity: round(velocity, 3),
      noise,
    };
    this.frames.push(frame);
    const live: NwLiveFrame = {
      t: frame.t,
      rms: frame.rms,
      motion: frame.motion,
      velocity: frame.velocity ?? 0,
      noise,
      ...(scope ? { scope } : {}),
    };
    this.liveQueue.push(live);
    if (this.liveQueue.length > 50) this.liveQueue.splice(0, this.liveQueue.length - 50);

    // Keep at most 60 s while offline.
    const cutoff = Date.now() - OFFLINE_BUFFER_MS;
    let drop = 0;
    while (drop < this.frames.length && this.frames[drop].t < cutoff) drop++;
    if (drop > 0) {
      this.frames.splice(0, drop);
      this.emit({
        droppedFrames: this.state.droppedFrames + drop,
        droppedBatches:
          this.state.droppedBatches +
          Math.ceil(drop / (POST_INTERVAL_MS / FRAME_INTERVAL_MS)),
      });
    }
    const history = [...this.state.history, live].filter(
      (f) => frame.t - f.t <= TRACE_WINDOW_MS
    );
    this.emit({
      lastFrame: frame,
      buffered: this.frames.length,
      scope,
      history,
      echo,
    });
  }

  /** Sends whole seconds only, so each second's frames arrive in one batch. */
  private async flush() {
    const config = this.config;
    if (!config || this.posting || Date.now() < this.nextAttemptAt) return;
    const currentSecond = Math.floor(Date.now() / 1000);
    const ready = this.frames.filter((f) => Math.floor(f.t / 1000) < currentSecond);
    if (ready.length === 0) return;

    const payload: NwIngestPayload = {
      device: {
        id: config.id,
        name: config.name,
        room: config.room,
        role: config.role,
        ...(this.state.capabilities ? { capabilities: this.state.capabilities } : {}),
        health: {
          framesSent: this.state.framesSent,
          droppedBatches: this.state.droppedBatches,
          droppedFrames: this.state.droppedFrames,
          startedAt: this.startedAt,
          wakeLock: this.state.wakeLock,
        },
      },
      mode: this.state.mode,
      frames: ready,
    };
    const body = JSON.stringify(payload);
    this.posting = true;
    this.emit({ lastPayload: body });
    try {
      const res = await fetch('/api/night-watch/ingest', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [INGEST_TOKEN_HEADER]: config.token,
        },
        body,
      });
      const json: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const msg =
          typeof json === 'object' &&
          json !== null &&
          typeof Reflect.get(json, 'error') === 'string'
            ? String(Reflect.get(json, 'error'))
            : `HTTP ${res.status}`;
        throw new Error(msg);
      }
      const lastT = ready[ready.length - 1].t;
      this.frames = this.frames.filter((f) => f.t > lastT);
      this.failures = 0;
      this.nextAttemptAt = 0;
      const field = (key: string): unknown =>
        typeof json === 'object' && json !== null ? Reflect.get(json, key) : undefined;
      const created = Number(field('events') ?? 0);
      const scanUntil = field('scanUntil');
      if (typeof scanUntil === 'number' && scanUntil !== this.state.scanUntil) {
        // A later scan than the one we had is a rescan: re-measure the still sonar
        // baseline too, while the room is meant to be quiet.
        if (this.state.scanUntil !== null && scanUntil > this.state.scanUntil) {
          this.detector?.recalibrate(Date.now(), SONAR_CALIBRATION_MS);
        }
        this.emit({ scanUntil });
      }
      if (created > 0) {
        this.emit({ alertTimes: [...this.state.alertTimes, lastT].slice(-20) });
      }
      this.emit({
        framesSent: this.state.framesSent + ready.length,
        batchesSent: this.state.batchesSent + 1,
        buffered: this.frames.length,
        lastOkAt: Date.now(),
        lastError: null,
        serverDevice:
          typeof json === 'object' && json !== null
            ? parseServerDevice(Reflect.get(json, 'device'))
            : null,
      });
    } catch (error) {
      this.failures++;
      const delay = Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** (this.failures - 1));
      this.nextAttemptAt = Date.now() + delay;
      this.emit({
        lastError: `${error instanceof Error ? error.message : 'Send failed'} (retrying in ${Math.round(delay / 1000)} s)`,
      });
    } finally {
      this.posting = false;
    }
  }

  /**
   * Pushes the latest frames to the live relay so dashboards draw them as they happen.
   * Best effort: a failed push is dropped (ingest still stores every second).
   */
  private async pushLive() {
    const config = this.config;
    if (!config || this.livePosting || this.liveQueue.length === 0) return;
    const frames = this.liveQueue;
    this.liveQueue = [];
    this.livePosting = true;
    try {
      await fetch('/api/night-watch/live', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [INGEST_TOKEN_HEADER]: config.token,
        },
        body: JSON.stringify({ deviceId: config.id, frames }),
      });
    } catch {
      // Live view only; nothing to retry.
    } finally {
      this.livePosting = false;
    }
  }

  // -------------------------------------------------------------------------
  // Wake lock and cleanup
  // -------------------------------------------------------------------------

  private async requestWakeLock() {
    if (!('wakeLock' in navigator)) {
      this.emit({ wakeLock: false });
      return;
    }
    try {
      this.wakeLock = await navigator.wakeLock.request('screen');
      this.emit({ wakeLock: true });
      this.wakeLock.addEventListener('release', () => this.emit({ wakeLock: false }));
    } catch {
      this.emit({ wakeLock: false });
    }
  }

  // Closing or leaving the page: tell the dashboard now. If the page comes back from
  // the back/forward cache, the next live batch marks it online again.
  private onPageHide = () => this.sayGoodbye();

  /** Tells the server this sensor is going away, so dashboards show it offline now. */
  private sayGoodbye() {
    const config = this.config;
    if (!config) return;
    // keepalive lets the request finish while the page unloads.
    void fetch('/api/night-watch/live', {
      method: 'POST',
      keepalive: true,
      headers: {
        'content-type': 'application/json',
        [INGEST_TOKEN_HEADER]: config.token,
      },
      body: JSON.stringify({ deviceId: config.id, frames: [], bye: true }),
    }).catch(() => undefined);
  }

  private onVisibility = () => {
    if (document.visibilityState === 'visible' && !this.stopped && !this.state.wakeLock) {
      void this.requestWakeLock();
    }
  };

  private teardown() {
    if (this.frameTimer) clearInterval(this.frameTimer);
    if (this.sonarTimer) clearInterval(this.sonarTimer);
    this.sonarTimer = null;
    this.detector = null;
    if (this.postTimer) clearInterval(this.postTimer);
    if (this.liveTimer) clearInterval(this.liveTimer);
    this.frameTimer = null;
    this.postTimer = null;
    this.liveTimer = null;
    this.liveQueue = [];
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('pagehide', this.onPageHide);
    this.sayGoodbye();
    this.stopTone();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    void this.wakeLock?.release().catch(() => undefined);
    this.wakeLock = null;
    if (this.ownsCtx) void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
    this.passive = null;
    this.sonar = null;
    this.prevMag = null;
  }
}
