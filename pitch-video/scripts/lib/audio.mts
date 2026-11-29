// Small helpers for synthesizing audio in plain Node and saving it as MP3.
// Encoding uses the ffmpeg that ships with Remotion (it has encoders but no synth filters).
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const RATE = 44100;

// Seeded random numbers, so every run produces the same sound.
export const makeRandom = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// A resonant filter whose cutoff can change every sample (RBJ biquad).
export const makeFilter = (type: "lowpass" | "highpass" | "bandpass", q = 0.7) => {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x: number, freq: number) => {
    const w = (2 * Math.PI * Math.min(freq, RATE * 0.45)) / RATE;
    const alpha = Math.sin(w) / (2 * q);
    const cos = Math.cos(w);
    const [b0, b1, b2] =
      type === "lowpass"
        ? [(1 - cos) / 2, 1 - cos, (1 - cos) / 2]
        : type === "highpass"
          ? [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2]
          : [alpha, 0, -alpha];
    const a0 = 1 + alpha;
    const y = (b0 * x + b1 * x1 + b2 * x2 + 2 * cos * y1 - (1 - alpha) * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
};

// Feedback-delay reverb, different per channel so it sounds wide.
export const reverb = (dry: Float32Array, delaysMs: number[], feedback = 0.55) => {
  const wet = new Float32Array(dry.length);
  for (const ms of delaysMs) {
    const d = Math.round((ms / 1000) * RATE);
    const line = new Float32Array(dry.length);
    for (let i = 0; i < dry.length; i++) line[i] = dry[i] + (i >= d ? feedback * line[i - d] : 0);
    for (let i = 0; i < dry.length; i++) wet[i] += line[i] / delaysMs.length;
  }
  return wet;
};

// Normalizes to `peakDb`, short fades at both ends to avoid clicks, then writes an MP3.
export const saveMp3 = (channels: Float32Array[], out: string, peakDb = -1) => {
  const length = channels[0].length;
  const peak = Math.max(...channels.map((c) => c.reduce((m, s) => Math.max(m, Math.abs(s)), 0)));
  const gain = 10 ** (peakDb / 20) / (peak || 1);
  const edge = Math.round(0.005 * RATE);
  const pcm = Buffer.alloc(length * 4);
  for (let i = 0; i < length; i++) {
    const fade = Math.min(1, i / edge, (length - 1 - i) / edge);
    for (let ch = 0; ch < 2; ch++) {
      const s = channels[Math.min(ch, channels.length - 1)][i] * gain * fade;
      pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 4 + ch * 2);
    }
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(2, 22);
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 4, 28);
  header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);

  const dir = mkdtempSync(join(tmpdir(), "pitch-audio-"));
  const wav = join(dir, "audio.wav");
  writeFileSync(wav, Buffer.concat([header, pcm]));
  try {
    execFileSync(
      "pnpm",
      ["exec", "remotion", "ffmpeg", "-v", "error", "-y", "-i", wav, "-c:a", "libmp3lame", "-b:a", "192k", out],
      { stdio: "inherit" },
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};
