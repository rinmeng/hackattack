// SoundWave-style Doppler motion from the echo of an inaudible tone. Pure.

import {
  SONAR_EDGE_RATIO,
  SONAR_MAX_SCAN_BINS,
  SONAR_PEAK_SEARCH_BINS,
  SONAR_SECOND_PEAK_RATIO,
  SONAR_SECOND_PEAK_SEARCH_BINS,
  SPEED_OF_SOUND,
} from '../constants';
import { median } from '../stats';

export function binOf(hz: number, sampleRate: number, fftSize: number): number {
  return Math.round(hz / (sampleRate / fftSize));
}

export function peakNear(freqDb: Float32Array, bin: number): number {
  let best = bin;
  for (let i = bin - SONAR_PEAK_SEARCH_BINS; i <= bin + SONAR_PEAK_SEARCH_BINS; i++) {
    if (i > 0 && i < freqDb.length && freqDb[i] > freqDb[best]) best = i;
  }
  return best;
}

/** Peak level, local noise floor and SNR (dB) of a tone at `bin`. */
export function toneSnr(freqDb: Float32Array, bin: number) {
  const p = peakNear(freqDb, bin);
  const noise: number[] = [];
  for (let d = 20; d <= 60; d++) {
    for (const i of [p - d, p + d]) {
      if (i > 0 && i < freqDb.length && Number.isFinite(freqDb[i])) noise.push(freqDb[i]);
    }
  }
  const peakDb = freqDb[p];
  const noiseDb = noise.length > 0 ? median(noise) : -160;
  return { peakDb, noiseDb, snrDb: Number.isFinite(peakDb) ? peakDb - noiseDb : 0 };
}

export interface Bandwidth {
  /** Whole bins either side of the peak above the 10% edge (SoundWave's count). */
  left: number;
  right: number;
  /**
   * The same edges to a fraction of a bin: where the amplitude actually crosses 10%,
   * by linear interpolation. Used for a smooth velocity reading.
   */
  leftFrac: number;
  rightFrac: number;
}

/**
 * Scans outward from the tone's peak while amplitude stays above 10% of the peak. When
 * it drops, SoundWave's second-peak rule looks a few bins further for a bin above 30%
 * of the peak and, if found, continues from there.
 */
export function toneBandwidth(freqDb: Float32Array, bin: number): Bandwidth {
  const p = peakNear(freqDb, bin);
  const amp = (i: number) =>
    i > 0 && i < freqDb.length && Number.isFinite(freqDb[i]) ? 10 ** (freqDb[i] / 20) : 0;
  const peak = amp(p);
  if (peak <= 0) return { left: 0, right: 0, leftFrac: 0, rightFrac: 0 };
  const threshold = SONAR_EDGE_RATIO * peak;

  /** Edge bin plus the fraction of the next bin before amplitude drops below 10%. */
  const fractional = (dir: 1 | -1, edge: number): number => {
    const inside = edge === 0 ? peak : amp(p + dir * edge);
    const outside = amp(p + dir * (edge + 1));
    if (inside <= outside) return edge;
    return edge + Math.min(1, Math.max(0, (inside - threshold) / (inside - outside)));
  };

  const scan = (dir: 1 | -1): number => {
    let edge = 0;
    let k = 1;
    while (k <= SONAR_MAX_SCAN_BINS) {
      if (amp(p + dir * k) >= SONAR_EDGE_RATIO * peak) {
        edge = k;
        k++;
        continue;
      }
      let next = 0;
      for (let j = 1; j <= SONAR_SECOND_PEAK_SEARCH_BINS; j++) {
        if (k + j > SONAR_MAX_SCAN_BINS) break;
        if (amp(p + dir * (k + j)) >= SONAR_SECOND_PEAK_RATIO * peak) {
          next = k + j;
          break;
        }
      }
      if (next === 0) break;
      edge = next;
      k = next + 1;
    }
    return edge;
  };

  const left = scan(-1);
  const right = scan(1);
  return {
    left,
    right,
    leftFrac: fractional(-1, left),
    rightFrac: fractional(1, right),
  };
}

/** Total shifted bins beyond the still calibration (0 = no motion). */
export function motionScore(bw: Bandwidth, calibration: Bandwidth): number {
  return (
    Math.max(0, bw.left - calibration.left) + Math.max(0, bw.right - calibration.right)
  );
}

/** Speed implied by a Doppler shift: shift = 2 v f0 / c. */
export function dopplerSpeed(shiftHz: number, toneHz: number): number {
  return (shiftHz * SPEED_OF_SOUND) / (2 * toneHz);
}

/** dB values around the tone's peak, for the live sonar view. */
export function spectrumAround(
  freqDb: Float32Array,
  bin: number,
  radius: number
): { db: number[]; center: number } {
  const p = peakNear(freqDb, bin);
  const db: number[] = [];
  for (let i = p - radius; i <= p + radius; i++) {
    const v = i > 0 && i < freqDb.length ? freqDb[i] : -160;
    db.push(Number.isFinite(v) ? Math.round(v * 10) / 10 : -160);
  }
  return { db, center: radius };
}
