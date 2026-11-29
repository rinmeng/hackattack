// Synthesizes the background music locally (ElevenLabs' music API needs a paid plan):
// an ambient chord pad with a soft sonar ping, and a beat that drops in when the logo is revealed.
//
//   pnpm music [seconds]   # default 70, writes public/audio/music.mp3
//
// The tempo is chosen so beats line up with the video: the beat starts on beat 16 (9.33 s, the
// Reveal scene), drops out for the Alfred phone call (beats 54–96, 31.5–56 s) so the voices
// stay clear, and stops on beat 106 (61.8 s, just before the Outro's hit at 62.4 s). If scene lengths in
// src/PitchVideo.tsx change, update GROOVE.
import { fileURLToPath } from "node:url";
import { makeFilter, makeRandom, RATE, reverb, saveMp3 } from "./lib/audio.mts";

const seconds = Number(process.argv[2] ?? 70);
const out = fileURLToPath(new URL("../public/audio/music.mp3", import.meta.url));
const length = Math.round(seconds * RATE);

const BEAT = 7 / 12; // seconds per beat (≈103 BPM), 17.5 video frames
// [first beat, last beat) ranges where the drums play.
const GROOVE = [
  [16, 54], // Reveal → end of the dashboard alert
  [96, 106], // Privacy → Outro
];
const HATS_START = 24;

// Am7 → Fmaj7 → Cmaj7 → G6, two bars (8 beats) each, looping.
const CHORDS = [
  [110.0, 164.81, 196.0, 261.63],
  [87.31, 130.81, 164.81, 220.0],
  [130.81, 196.0, 246.94, 329.63],
  [98.0, 146.83, 246.94, 329.63],
];
const CHORD_SECONDS = 8 * BEAT;

const rnd = makeRandom(11);
const hatFilter = makeFilter("highpass", 0.8);
const bassFilter = makeFilter("lowpass", 0.9);
const pad = new Float32Array(length);
const drums = new Float32Array(length);

for (let i = 0; i < length; i++) {
  const t = i / RATE;
  const beat = t / BEAT;
  const sinceBeat = (beat % 1) * BEAT;
  const inGroove = GROOVE.some(([from, to]) => beat >= from && beat < to);

  // Pad: each chord swells in and out; two slightly detuned sines per note.
  const chord = CHORDS[Math.floor(t / CHORD_SECONDS) % CHORDS.length];
  const swell = Math.sin((Math.PI * (t % CHORD_SECONDS)) / CHORD_SECONDS) ** 0.4;
  let p = 0;
  for (const f of chord) p += Math.sin(2 * Math.PI * f * t) + 0.6 * Math.sin(2 * Math.PI * f * 1.004 * t);
  // While the beat plays, the pad dips on every kick so the groove "pumps".
  const pump = inGroove ? 0.55 + 0.45 * Math.min(1, sinceBeat / 0.25) : 1;
  // Sonar ping every 2 beats.
  const sincePing = ((beat + 1) % 2) * BEAT;
  const ping = Math.sin(2 * Math.PI * 1760 * t) * Math.exp(-sincePing / 0.12);
  pad[i] = 0.07 * swell * pump * p + 0.05 * ping;

  if (!inGroove) continue;
  // Kick on every beat.
  const kickPitch = 45 + 110 * Math.exp(-sinceBeat / 0.035);
  const kick = Math.sin(2 * Math.PI * kickPitch * sinceBeat) * Math.exp(-sinceBeat / 0.16);
  // Bass: the chord's root, one octave down, plucked on each beat.
  const bass = bassFilter(Math.sign(Math.sin(Math.PI * chord[0] * t)), 260) * Math.exp(-sinceBeat / 0.22);
  // Hi-hat on the off-beats.
  const sinceHat = ((beat + 0.5) % 1) * BEAT;
  const hat = beat >= HATS_START ? hatFilter(rnd() * 2 - 1, 7000) * Math.exp(-sinceHat / 0.025) : 0;
  drums[i] = 0.55 * kick + 0.22 * bass + 0.16 * hat;
}

// Reverb on the pad only, so the drums stay tight. Fade in over 2 s and out over 3 s.
const channels = [
  [113, 167, 241],
  [127, 181, 263],
].map((delays) => {
  const wet = reverb(pad, delays);
  return pad.map((s, i) => {
    const t = i / RATE;
    const fade = Math.min(1, t / 2, (seconds - t) / 3);
    return fade * (0.55 * s + 0.45 * wet[i] + drums[i]);
  });
});
saveMp3(channels, out, -2);
console.log(`music: ${out}`);
