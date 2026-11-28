// Alert sounds, synthesized with Web Audio so there are no audio files to ship.

import type { NwAlertSound } from '@/lib/types';

/** Options for the dashboard's sound picker, in display order. */
export const ALERT_SOUNDS: readonly { value: NwAlertSound; label: string }[] = [
  { value: 'beep', label: 'Beep' },
  { value: 'ding', label: 'Ding' },
  { value: 'chime', label: 'Chime' },
  { value: 'alarm', label: 'Alarm' },
  { value: 'siren', label: 'Siren' },
];

export const DEFAULT_ALERT_SOUND: NwAlertSound = 'ding';

export const isAlertSound = (v: unknown): v is NwAlertSound =>
  ALERT_SOUNDS.some((s) => s.value === v);

/** One tone with a fast attack and exponential decay. */
function tone(
  ctx: AudioContext,
  freq: number,
  start: number,
  length: number,
  peak: number,
  type: OscillatorType = 'sine'
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length + 0.02);
}

/** Plays the chosen alert sound once. */
export function playAlertSound(ctx: AudioContext, sound: NwAlertSound) {
  const t = ctx.currentTime;
  switch (sound) {
    case 'beep':
      tone(ctx, 880, t, 0.18, 0.15);
      break;
    case 'ding':
      // Bell: a fundamental plus quieter inharmonic partials, long ring.
      tone(ctx, 1320, t, 1.6, 0.25);
      tone(ctx, 1320 * 2.76, t, 0.9, 0.06);
      tone(ctx, 1320 * 5.4, t, 0.4, 0.03);
      break;
    case 'chime':
      // Two-note doorbell, high then low.
      tone(ctx, 1046.5, t, 0.9, 0.22);
      tone(ctx, 784, t + 0.35, 1.3, 0.22);
      break;
    case 'alarm':
      // Six fast square-wave pulses, like an alarm clock.
      for (let i = 0; i < 6; i++) tone(ctx, 1000, t + i * 0.16, 0.1, 0.12, 'square');
      break;
    case 'siren': {
      // Rising and falling sweep, twice (about 2 s).
      // Own envelope: held level, so the second sweep is as loud as the first.
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(600, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.05);
      gain.gain.setValueAtTime(0.12, t + 1.9);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 2.02);
      for (let i = 0; i < 2; i++) {
        osc.frequency.linearRampToValueAtTime(1200, t + i + 0.5);
        osc.frequency.linearRampToValueAtTime(600, t + i + 1);
      }
      break;
    }
  }
}
