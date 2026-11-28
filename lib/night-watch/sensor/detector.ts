// On-device sonar motion gating, after feature/afterlife-sonar. Pure apart from its own
// state. Each frame is checked against a still baseline:
// 1. guard band (16–16.8 kHz): broadband noise such as claps, talk or keys → ignored;
// 2. echo energy beside the tone (relative to the peak, above the still level, z ≥ 3);
// 3. a signed shift (energy centroid, ≥ 2 bins), so symmetric spreading cancels;
// 4. the same direction for SUSTAIN_FRAMES frames in a row.
// Velocity comes from the echo's energy centroid, so weak echoes well below the 10%
// edge still register.

import { SONAR_MAX_SCAN_BINS } from '../constants';
import { binOf, dopplerSpeed, peakNear } from './sonar';

const RADIUS = SONAR_MAX_SCAN_BINS;
/** Bins either side of the peak left out as the tone's own main lobe. */
const EXCLUSION_BINS = 2;
const GUARD_NOISE_Z = 4;
/** Frames ignored after noise, so a clap's tail doesn't count. */
const NOISE_HOLD_MS = 250;
const PROXIMITY_Z = 3;
const VELOCITY_MIN_Z = 2;
const MIN_SHIFT_BINS = 2;
/** At SONAR_TICK_MS (20 ms) this is about 160 ms of consistent motion. */
const SUSTAIN_FRAMES = 8;
const DRIFT_IDLE_MS = 3_000;
const DRIFT_ALPHA = 0.002;

export interface SonarSample {
  /** Amplitude / peak amplitude for offsets −RADIUS..RADIUS. */
  ratios: Float32Array;
  /** Mean linear amplitude in the guard band. */
  guard: number;
}

export interface SonarResult {
  noise: boolean;
  moving: boolean;
  velocity: number;
  z: number;
}

interface Stat {
  mean: number;
  std: number;
}

function stat(xs: number[]): Stat {
  const mean = xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const v = xs.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, xs.length - 1);
  return { mean, std: Math.sqrt(v) };
}

const z = (x: number, s: Stat, abs: number) =>
  (x - s.mean) / Math.max(s.std, Math.abs(s.mean) * 0.05, abs);

export function sampleSonar(
  freqDb: Float32Array,
  toneHz: number,
  sampleRate: number,
  fftSize: number
): SonarSample {
  const amp = (i: number) =>
    i > 0 && i < freqDb.length && Number.isFinite(freqDb[i]) ? 10 ** (freqDb[i] / 20) : 0;
  const p = peakNear(freqDb, binOf(toneHz, sampleRate, fftSize));
  const peak = amp(p) || 1e-12;
  const ratios = new Float32Array(2 * RADIUS + 1);
  for (let d = -RADIUS; d <= RADIUS; d++) ratios[d + RADIUS] = amp(p + d) / peak;
  const guardHiHz = Math.min(16_800, toneHz - 1_000);
  const lo = binOf(guardHiHz - 800, sampleRate, fftSize);
  const hi = binOf(guardHiHz, sampleRate, fftSize);
  let sum = 0;
  for (let k = lo; k <= hi; k++) sum += amp(k);
  return { ratios, guard: sum / Math.max(1, hi - lo + 1) };
}

export class SonarDetector {
  private mean = new Float32Array(2 * RADIUS + 1);
  private left: Stat = { mean: 0, std: 0 };
  private right: Stat = { mean: 0, std: 0 };
  private guard: Stat = { mean: 0, std: 0 };
  private runSign = 0;
  private run = 0;
  private noiseUntil = -Infinity;
  private lastActive = 0;
  private capture: { until: number; samples: SonarSample[] } | null = null;

  private readonly toneHz: number;
  private readonly hzPerBin: number;

  constructor(toneHz: number, hzPerBin: number) {
    this.toneHz = toneHz;
    this.hzPerBin = hzPerBin;
  }

  /** Builds the still baseline from samples taken while the room is still. */
  calibrate(samples: SonarSample[], now: number): void {
    if (samples.length === 0) return;
    this.mean.fill(0);
    for (const s of samples)
      for (let i = 0; i < s.ratios.length; i++) this.mean[i] += s.ratios[i];
    for (let i = 0; i < this.mean.length; i++) this.mean[i] /= samples.length;
    const sides = samples.map((s) => this.excess(s));
    this.left = stat(sides.map((e) => e.left));
    this.right = stat(sides.map((e) => e.right));
    this.guard = stat(samples.map((s) => s.guard));
    this.run = 0;
    this.runSign = 0;
    this.lastActive = now;
  }

  /** Echo energy above the still level on each side, and its signed centroid. */
  private excess(s: SonarSample) {
    let left = 0;
    let right = 0;
    let moment = 0;
    for (let d = -RADIUS; d <= RADIUS; d++) {
      if (Math.abs(d) <= EXCLUSION_BINS) continue;
      const e = Math.max(0, s.ratios[d + RADIUS] - this.mean[d + RADIUS]);
      if (d < 0) left += e;
      else right += e;
      moment += d * e;
    }
    const total = left + right;
    return { left, right, shift: total > 0 ? moment / total : 0 };
  }

  /** Re-measures the still baseline over the next `ms` (a rescan from the dashboard). */
  recalibrate(now: number, ms: number): void {
    this.capture = { until: now + ms, samples: [] };
  }

  get calibrating(): boolean {
    return this.capture !== null;
  }

  process(s: SonarSample, now: number): SonarResult {
    if (this.capture) {
      this.capture.samples.push(s);
      if (now >= this.capture.until) {
        this.calibrate(this.capture.samples, now);
        this.capture = null;
      }
      return { noise: false, moving: false, velocity: 0, z: 0 };
    }
    if (z(s.guard, this.guard, 1e-7) > GUARD_NOISE_Z)
      this.noiseUntil = now + NOISE_HOLD_MS;
    if (now < this.noiseUntil) {
      this.run = 0;
      this.runSign = 0;
      this.lastActive = now;
      return { noise: true, moving: false, velocity: 0, z: 0 };
    }
    const e = this.excess(s);
    const zz = Math.max(z(e.left, this.left, 1e-4), z(e.right, this.right, 1e-4), 0);
    const sign =
      zz >= PROXIMITY_Z && Math.abs(e.shift) >= MIN_SHIFT_BINS ? Math.sign(e.shift) : 0;
    if (sign !== 0 && sign === this.runSign) this.run++;
    else {
      this.runSign = sign;
      this.run = sign !== 0 ? 1 : 0;
    }
    const moving = this.run >= SUSTAIN_FRAMES;
    if (zz >= VELOCITY_MIN_Z) this.lastActive = now;
    else if (now - this.lastActive >= DRIFT_IDLE_MS) this.drift(s, e);
    return {
      noise: false,
      moving,
      velocity:
        zz >= VELOCITY_MIN_Z ? dopplerSpeed(e.shift * this.hzPerBin, this.toneHz) : 0,
      z: zz,
    };
  }

  /** After a quiet spell, follow slow changes (a fan, a moved chair). */
  private drift(s: SonarSample, e: { left: number; right: number }): void {
    const a = DRIFT_ALPHA;
    for (let i = 0; i < this.mean.length; i++)
      this.mean[i] += a * (s.ratios[i] - this.mean[i]);
    this.left.mean += a * (e.left - this.left.mean);
    this.right.mean += a * (e.right - this.right.mean);
    this.guard.mean += a * (s.guard - this.guard.mean);
  }
}
