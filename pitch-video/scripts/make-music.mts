// Synthesizes the background music locally (ElevenLabs' music API needs a paid plan):
// a slow ambient chord pad with a soft sonar "ping" every two seconds.
//
//   pnpm music [seconds]   # default 44, writes public/audio/music.mp3
//
// The audio is computed here in plain Node and written as a WAV, then encoded to MP3 with
// the ffmpeg that ships with Remotion (which has encoders but no synth filters).
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const seconds = Number(process.argv[2] ?? 44);
const out = fileURLToPath(new URL("../public/audio/music.mp3", import.meta.url));
const RATE = 44100;
const length = Math.round(seconds * RATE);

// Am7 → Fmaj7 → Cmaj7 → G6, four seconds each, looping.
const CHORDS = [
  [110.0, 164.81, 196.0, 261.63],
  [87.31, 130.81, 164.81, 220.0],
  [130.81, 196.0, 246.94, 329.63],
  [98.0, 146.83, 246.94, 329.63],
];
const CHORD_SECONDS = 4;

const dry = new Float32Array(length);
for (let i = 0; i < length; i++) {
  const t = i / RATE;
  const chord = CHORDS[Math.floor(t / CHORD_SECONDS) % CHORDS.length];
  // Each chord swells in and out, so chord changes happen near silence.
  const swell = Math.sin((Math.PI * (t % CHORD_SECONDS)) / CHORD_SECONDS) ** 0.5;
  let pad = 0;
  for (const f of chord) {
    // Two slightly detuned sines per note give a warm, chorused tone.
    pad += Math.sin(2 * Math.PI * f * t) + 0.6 * Math.sin(2 * Math.PI * f * 1.004 * t);
  }
  // Sonar ping: a short decaying 1.76 kHz tone every 2 s, starting at 0.5 s.
  const sincePing = (t + 1.5) % 2;
  const ping = Math.sin(2 * Math.PI * 1760 * t) * Math.exp(-9 * sincePing);
  dry[i] = 0.07 * swell * pad + 0.06 * ping;
}

// Simple stereo reverb: a few feedback delays per side blur the swells into each other.
const reverb = (delaysMs: number[]) => {
  const wet = new Float32Array(length);
  for (const ms of delaysMs) {
    const d = Math.round((ms / 1000) * RATE);
    const line = new Float32Array(length);
    for (let i = 0; i < length; i++) line[i] = dry[i] + (i >= d ? 0.6 * line[i - d] : 0);
    for (let i = 0; i < length; i++) wet[i] += line[i] / delaysMs.length;
  }
  return wet;
};
const channels = [reverb([113, 167, 241]), reverb([127, 181, 263])].map((wet) =>
  wet.map((w, i) => 0.55 * dry[i] + 0.45 * w),
);

// Fade in over 2 s and out over the last 3 s, then normalize to a -3 dB peak.
const peak = Math.max(...channels.map((c) => c.reduce((m, s) => Math.max(m, Math.abs(s)), 0)));
const gain = 10 ** (-3 / 20) / peak;
const pcm = Buffer.alloc(length * 4);
for (let i = 0; i < length; i++) {
  const t = i / RATE;
  const fade = Math.min(1, t / 2, (seconds - t) / 3);
  channels.forEach((c, ch) => pcm.writeInt16LE(Math.round(c[i] * gain * fade * 32767), i * 4 + ch * 2));
}

// 16-bit stereo WAV header.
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

const dir = mkdtempSync(join(tmpdir(), "pitch-music-"));
const wav = join(dir, "music.wav");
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
console.log(`music: ${out}`);
