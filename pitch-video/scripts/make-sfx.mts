// Synthesizes the sound effects into public/audio/sfx/. Nothing to license or download.
//
//   pnpm sfx
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { makeFilter, makeRandom, RATE, reverb, saveMp3 } from "./lib/audio.mts";

const dir = fileURLToPath(new URL("../public/audio/sfx/", import.meta.url));
mkdirSync(dir, { recursive: true });

type Voice = (t: number, i: number) => number;
const render = (seconds: number, voice: Voice) => {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (let i = 0; i < out.length; i++) out[i] = voice(i / RATE, i);
  return out;
};
const stereo = (mono: Float32Array, roomMs = [0, 0], mix = 0) =>
  [roomMs[0], roomMs[1]].map((ms, ch) => {
    if (!mix) return mono;
    const wet = reverb(mono, [ms, ms * 1.37, ms * 1.81], 0.45);
    return mono.map((s, i) => (1 - mix) * s + mix * wet[i] * (ch ? 1 : 0.95));
  });
const save = (name: string, channels: Float32Array[], peakDb = -1) => {
  saveMp3(channels, `${dir}${name}.mp3`, peakDb);
  console.log(`sfx: ${name}.mp3`);
};

// Whoosh: noise through a band-pass that sweeps up and back down, panned left to right.
{
  const rnd = makeRandom(1);
  const len = 0.7;
  const bp = makeFilter("bandpass", 1.4);
  const mono = render(len, (t) => {
    const p = t / len;
    const env = Math.sin(Math.PI * Math.min(1, p / 0.9)) ** 2;
    const freq = 350 + 3200 * Math.sin(Math.PI * Math.min(1, p * 1.1)) ** 1.5;
    return env * bp(rnd() * 2 - 1, freq);
  });
  const pan = (ch: number) => mono.map((s, i) => s * (ch ? i / mono.length : 1 - i / mono.length) ** 0.5);
  save("whoosh", [pan(0), pan(1)]);
}

// Impact: a falling sub-bass thump plus a short noise crack, in a small room.
{
  const rnd = makeRandom(2);
  const lp = makeFilter("lowpass", 0.8);
  let phase = 0;
  const mono = render(1.6, (t) => {
    const f = 38 + 110 * Math.exp(-t / 0.06);
    phase += (2 * Math.PI * f) / RATE;
    const sub = Math.sin(phase) * Math.exp(-t / 0.42);
    const crack = lp(rnd() * 2 - 1, 900 + 5000 * Math.exp(-t / 0.03)) * Math.exp(-t / 0.09);
    return 0.9 * sub + 0.7 * crack;
  });
  save("impact", stereo(mono, [61, 73], 0.25));
}

// Riser: noise and a tone that both climb, getting louder, then cut off.
{
  const rnd = makeRandom(3);
  const len = 1.3;
  const bp = makeFilter("bandpass", 2);
  let phase = 0;
  const mono = render(len, (t) => {
    const p = t / len;
    phase += (2 * Math.PI * (180 * 2 ** (p * 2.6))) / RATE;
    return p ** 2.2 * (0.8 * bp(rnd() * 2 - 1, 400 + 7000 * p ** 2) + 0.25 * Math.sin(phase));
  });
  save("riser", stereo(mono, [53, 67], 0.3));
}

// Sonar ping: a bell-like 1.76 kHz tone with echoes.
{
  const mono = render(1.8, (t) => {
    const env = Math.exp(-t / 0.22) * Math.min(1, t / 0.004);
    return env * (Math.sin(2 * Math.PI * 1760 * t) + 0.25 * Math.sin(2 * Math.PI * 2640 * t));
  });
  save("ping", stereo(mono, [180, 240], 0.45), -4);
}

// Pops: short downward blips, rising in pitch from pop-1 to pop-4 (for the stat tiles).
[620, 740, 880, 1050].forEach((base, n) => {
  let phase = 0;
  const mono = render(0.22, (t) => {
    phase += (2 * Math.PI * base * (1 + 1.4 * Math.exp(-t / 0.018))) / RATE;
    return Math.sin(phase) * Math.exp(-t / 0.05) * Math.min(1, t / 0.002);
  });
  save(`pop-${n + 1}`, stereo(mono, [37, 43], 0.15), -3);
});

// Click: a tiny UI tick.
{
  const rnd = makeRandom(5);
  const hp = makeFilter("highpass", 0.9);
  const mono = render(0.08, (t) =>
    Math.exp(-t / 0.008) * (0.7 * hp(rnd() * 2 - 1, 2500) + 0.6 * Math.sin(2 * Math.PI * 2100 * t)),
  );
  save("click", stereo(mono), -3);
}

// Chime: a two-note notification (E6 then A6).
{
  const note = (t: number, f: number) =>
    t < 0 ? 0 : Math.exp(-t / 0.28) * Math.min(1, t / 0.003) * (Math.sin(2 * Math.PI * f * t) + 0.2 * Math.sin(4 * Math.PI * f * t));
  const mono = render(1.2, (t) => note(t, 1318.5) + note(t - 0.13, 1760));
  save("chime", stereo(mono, [97, 131], 0.3), -3);
}

// Glitch: stuttering square-wave bursts and digital noise.
{
  const rnd = makeRandom(7);
  const slice = Math.round(0.028 * RATE);
  let freq = 300, gate = 1;
  const mono = render(0.5, (t, i) => {
    if (i % slice === 0) {
      freq = 150 + rnd() * 1800;
      gate = rnd() > 0.3 ? 1 : 0;
    }
    const square = Math.sign(Math.sin(2 * Math.PI * freq * t));
    const crushed = Math.round((0.6 * square + 0.5 * (rnd() * 2 - 1)) * 4) / 4;
    return gate * crushed * (1 - t / 0.5);
  });
  save("glitch", stereo(mono), -6);
}

// Ring: two "ring-ring" bursts of a classic dual-tone phone trill.
{
  const mono = render(2.2, (t) => {
    const inBurst = (t % 1.2 < 0.35 || (t % 1.2 > 0.45 && t % 1.2 < 0.8)) && t < 2.0;
    const trill = 0.5 + 0.5 * Math.sign(Math.sin(2 * Math.PI * 20 * t));
    return inBurst ? trill * (Math.sin(2 * Math.PI * 440 * t) + Math.sin(2 * Math.PI * 480 * t)) : 0;
  });
  save("ring", stereo(mono, [41, 53], 0.15), -6);
}

// Hang-up: three short descending beeps.
{
  const notes = [987.8, 784, 659.3];
  const mono = render(0.75, (t) => {
    const n = Math.floor(t / 0.22);
    const local = t - n * 0.22;
    return n < 3 && local < 0.16 ? Math.sin(2 * Math.PI * notes[n] * t) * Math.min(1, local / 0.005, (0.16 - local) / 0.01) : 0;
  });
  save("hangup", stereo(mono), -6);
}
