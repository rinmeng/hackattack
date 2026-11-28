// Passive audio features from one analyser snapshot. Pure; runs in the browser.

import {
  BAND_HIGH_HZ,
  BAND_LOW_HZ,
  BAND_MID_HZ,
  DB_FLOOR,
  LEVEL_MAX_HZ,
} from '../constants';

export interface PassiveFeatures {
  rms: number;
  low: number;
  mid: number;
  high: number;
  flux: number;
}

function toDb(power: number): number {
  return power > 0 ? Math.max(DB_FLOOR, 10 * Math.log10(power)) : DB_FLOOR;
}

/**
 * `freqDb` is AnalyserNode.getFloatFrequencyData output (dB per bin). Returns the
 * features plus this frame's linear magnitudes, which the next call needs for flux.
 *
 * The level ("RMS") is computed from bins up to 16 kHz rather than the raw waveform so
 * the inaudible sonar tone doesn't inflate it.
 */
export function passiveFeatures(
  freqDb: Float32Array,
  prevMag: Float32Array | null,
  sampleRate: number,
  fftSize: number
): { features: PassiveFeatures; mag: Float32Array } {
  const hzPerBin = sampleRate / fftSize;
  const maxBin = Math.min(freqDb.length - 1, Math.floor(LEVEL_MAX_HZ / hzPerBin));
  const mag = new Float32Array(maxBin + 1);
  let total = 0;
  let low = 0;
  let mid = 0;
  let high = 0;
  let flux = 0;
  let magSum = 0;

  for (let i = 1; i <= maxBin; i++) {
    const db = Number.isFinite(freqDb[i]) ? freqDb[i] : DB_FLOOR;
    const power = 10 ** (db / 10);
    const hz = i * hzPerBin;
    total += power;
    if (hz >= BAND_LOW_HZ[0] && hz < BAND_LOW_HZ[1]) low += power;
    else if (hz >= BAND_MID_HZ[0] && hz < BAND_MID_HZ[1]) mid += power;
    else if (hz >= BAND_HIGH_HZ[0] && hz < BAND_HIGH_HZ[1]) high += power;
    const m = Math.sqrt(power);
    mag[i] = m;
    magSum += m;
    if (prevMag && i < prevMag.length) flux += Math.max(0, m - prevMag[i]);
  }

  return {
    features: {
      rms: toDb(total),
      low: toDb(low),
      mid: toDb(mid),
      high: toDb(high),
      flux: prevMag && magSum > 0 ? flux / magSum : 0,
    },
    mag,
  };
}
