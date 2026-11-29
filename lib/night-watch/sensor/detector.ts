// On-device sonar motion gating, after feature/afterlife-sonar. Pure apart from its own
// state. Each frame is checked against a still baseline (medians, so a bit of movement
// while it's measured doesn't spoil it):
// 1. guard band (16–16.8 kHz): broadband noise such as claps, talk or keys → ignored;
// 2. echo energy on one side of the tone well above the still level (z ≥ 3), reaching
//    at least 2 bins out (a Doppler shift, not just the tone's own lobe);
// 3. that for SUSTAIN_FRAMES checks in a row, in any direction, so a wave counts.
// Velocity comes from the echo's signed energy centroid, so weak echoes well below
// SoundWave's 10% edge still register.

import { SONAR_MAX_SCAN_BINS } from '../constants';
import { median } from '../stats';
import { binOf, dopplerSpeed, peakNear } from './sonar';

const RADIUS = SONAR_MAX_SCAN_BINS;
/** Bins either side of the peak left out as the tone's own main lobe. */
const EXCLUSION_BINS = 2;
export const GUARD_NOISE_Z = 4;
/** Checks ignored after noise, so a clap's tail doesn't count. */
const NOISE_HOLD_MS = 250;
export const PROXIMITY_Z = 3;
const VELOCITY_MIN_Z = 2;
/** The echo's energy must sit at least this far from the tone, on average. */
const MIN_SHIFT_BINS = 2;
/** At SONAR_TICK_MS (20 ms) this is about 120 ms of motion (the sonar branch: 4–6). */
export const SUSTAIN_FRAMES = 6;
const DRIFT_IDLE_MS = 3_000;
const DRIFT_ALPHA = 0.002;
/** Makes MAD comparable to a standard deviation. */
const MAD_SCALE = 1.4826;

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
  /** Echo energy z of the stronger side (0 on noise). */
  z: number;
  /** Guard-band noise z. */
  guardZ: number;
}

interface Stat {
  mean: number;
  std: number;
}

/** Median and scaled MAD: robust to a few moving frames in the baseline. */
function robust(xs: number[]): Stat {
  const m = median(xs);
  return { mean: m, std: MAD_SCALE * median(xs.map((x) => Math.abs(x - m))) };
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

interface Excess {
  left: number;
  right: number;
  /** Energy-weighted mean distance from the tone, per side (bins). */
  leftDist: number;
  rightDist: number;
  /** Signed centroid over both sides (+ = higher pitch = toward). */
  shift: number;
}

export class SonarDetector {
  private readonly toneHz: number;
  private readonly hzPerBin: number;
  private mean = new Float32Array(2 * RADIUS + 1);
  private left: Stat = { mean: 0, std: 0 };
  private right: Stat = { mean: 0, std: 0 };
  private guard: Stat = { mean: 0, std: 0 };
  private run = 0;
  private noiseUntil = -Infinity;
  private lastActive = 0;
  private capture: { until: number; samples: SonarSample[] } | null = null;

  constructor(toneHz: number, hzPerBin: number) {
    this.toneHz = toneHz;
    this.hzPerBin = hzPerBin;
  }

  /** Builds the still baseline from samples taken while the room is still. */
  calibrate(samples: SonarSample[], now: number): void {
    if (samples.length === 0) return;
    for (let i = 0; i < this.mean.length; i++) {
      this.mean[i] = median(samples.map((s) => s.ratios[i]));
    }
    const sides = samples.map((s) => this.excess(s));
    this.left = robust(sides.map((e) => e.left));
    this.right = robust(sides.map((e) => e.right));
    this.guard = robust(samples.map((s) => s.guard));
    this.run = 0;
    this.lastActive = now;
  }

  /** Re-measures the still baseline over the next `ms` (a rescan from the dashboard). */
  recalibrate(now: number, ms: number): void {
    this.capture = { until: now + ms, samples: [] };
  }

  get calibrating(): boolean {
    return this.capture !== null;
  }

  /** Echo energy above the still level on each side, and where it sits. */
  private excess(s: SonarSample): Excess {
    let left = 0;
    let right = 0;
    let leftMoment = 0;
    let rightMoment = 0;
    for (let d = -RADIUS; d <= RADIUS; d++) {
      if (Math.abs(d) <= EXCLUSION_BINS) continue;
      const e = Math.max(0, s.ratios[d + RADIUS] - this.mean[d + RADIUS]);
      if (d < 0) {
        left += e;
        leftMoment += -d * e;
      } else {
        right += e;
        rightMoment += d * e;
      }
    }
    const total = left + right;
    return {
      left,
      right,
      leftDist: left > 0 ? leftMoment / left : 0,
      rightDist: right > 0 ? rightMoment / right : 0,
      shift: total > 0 ? (rightMoment - leftMoment) / total : 0,
    };
  }

  process(s: SonarSample, now: number): SonarResult {
    if (this.capture) {
      this.capture.samples.push(s);
      if (now >= this.capture.until) {
        this.calibrate(this.capture.samples, now);
        this.capture = null;
      }
      return { noise: false, moving: false, velocity: 0, z: 0, guardZ: 0 };
    }
    const guardZ = z(s.guard, this.guard, 1e-7);
    if (guardZ > GUARD_NOISE_Z) this.noiseUntil = now + NOISE_HOLD_MS;
    if (now < this.noiseUntil) {
      this.run = 0;
      this.lastActive = now;
      return { noise: true, moving: false, velocity: 0, z: 0, guardZ };
    }
    const e = this.excess(s);
    const zl = z(e.left, this.left, 1e-4);
    const zr = z(e.right, this.right, 1e-4);
    const zz = Math.max(zl, zr, 0);
    const dist = zr >= zl ? e.rightDist : e.leftDist;
    const gated = zz >= PROXIMITY_Z && dist >= MIN_SHIFT_BINS;
    this.run = gated ? this.run + 1 : 0;
    const moving = this.run >= SUSTAIN_FRAMES;
    if (zz >= VELOCITY_MIN_Z) this.lastActive = now;
    else if (now - this.lastActive >= DRIFT_IDLE_MS) this.drift(s, e);
    return {
      noise: false,
      moving,
      velocity:
        zz >= VELOCITY_MIN_Z ? dopplerSpeed(e.shift * this.hzPerBin, this.toneHz) : 0,
      z: zz,
      guardZ,
    };
  }

  /** After a quiet spell, follow slow changes (a fan, a moved chair). */
  private drift(s: SonarSample, e: Excess): void {
    const a = DRIFT_ALPHA;
    for (let i = 0; i < this.mean.length; i++) {
      this.mean[i] += a * (s.ratios[i] - this.mean[i]);
    }
    this.left.mean += a * (e.left - this.left.mean);
    this.right.mean += a * (e.right - this.right.mean);
    this.guard.mean += a * (s.guard - this.guard.mean);
  }
}
