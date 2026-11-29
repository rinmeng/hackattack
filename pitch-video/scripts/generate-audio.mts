// Generates the voiceover (one file per scene) with ElevenLabs.
//
//   pnpm audio            # voiceover
//   pnpm audio mom        # voiceover for the "Mom radar" cut
//   pnpm audio calls      # the Alfred vacation-call lines for both videos
//   pnpm audio music      # music from ElevenLabs instead of `pnpm music` (needs a paid plan)
//
// After changing a line, check its length (scenes in src/PitchVideo.tsx are sized to fit).
//
// The key comes from ELEVENLABS_API_KEY, which `pnpm audio` loads from .env
// (node --env-file). Files land in public/audio/ and are read by src/PitchVideo.tsx.
import { mkdir, writeFile } from "node:fs/promises";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";

const OUT_DIR = new URL("../public/audio/", import.meta.url);

// George: a pre-made voice, so it works on the free plan.
const VOICE_ID = "JBFqnCBsd6RMkjVDRZzb";
const VOICE_MODEL = "eleven_v4";

// One line per scene, in order. The file name matches the scene in PitchVideo.tsx.
export const SCRIPT = [
  { scene: "hook", text: "There's an old phone in your drawer. What if it could watch your home?" },
  { scene: "problem", text: "But nobody wants a camera in every room." },
  { scene: "reveal", text: "Meet Ultrasense. Your old phone is now a sonar." },
  {
    scene: "how-it-works",
    text: "It plays a tone too high for you to hear, and listens for the echo. When someone moves, the echo's pitch shifts. That's the Doppler effect.",
  },
  { scene: "alert", text: "So when it senses movement, your dashboard simply asks: was this you?" },
  { scene: "privacy", text: "No cameras. No recordings. Everything stays on your own network." },
  { scene: "outro", text: "Ultrasense. Give the phone in your drawer a new job." },
];

// The short vertical "Mom radar" cut (src/mom-radar/), made with `pnpm audio mom`.
export const MOM_SCRIPT = [
  { scene: "mom-match", text: "You're one kill away from winning the match... and Mom is coming up the stairs." },
  { scene: "mom-sensor", text: "But your old phone is in the hallway, running Ultrasense. It's a sonar." },
  { scene: "mom-alert", text: "The second someone heads for your door, your screen lights up." },
  { scene: "mom-save", text: "Alt-tab. Homework open. Crisis averted." },
  { scene: "mom-outro", text: "Ultrasense. Never get caught off guard again." },
];

// Vacation-mode phone call with Alfred (the voice agent on the Agent/vacation-alfred-voice
// branch), made with `pnpm audio calls`. Alfred's lines follow the app's own call copy in
// lib/night-watch/alfred-voice.ts and go through the "phone" filter so they sound like a call.
const ALFRED = "cjVigY5qzO86Huf0OWal"; // Eric: smooth, trustworthy
const CALL_LINES = [
  // Main pitch
  { file: "call-intro", voice: VOICE_ID, text: "And when you're away, Ultrasense doesn't just ping you. Alfred calls you." },
  {
    file: "call-alfred-1",
    voice: ALFRED,
    phone: true,
    text: "Hey, it's Alfred with Ultrasense. Sorry to bother you. We noticed movement in the living room while vacation mode's on. Quick check, are you safe right now?",
  },
  { file: "call-you-1", voice: "cgSgspJ2msm6clMCkdW9", text: "Yeah, I'm fine. That was probably the cat." }, // Jessica
  { file: "call-alfred-2", voice: ALFRED, phone: true, text: "Gotcha. I'll treat that as a false alarm. Sensors stay on. Talk soon." },
  // Mom radar
  { file: "mom-call-intro", voice: VOICE_ID, text: "Not even home? Turn on vacation mode, and Alfred gives you a call." },
  {
    file: "mom-call-alfred-1",
    voice: ALFRED,
    phone: true,
    text: "Hey, it's Alfred with Ultrasense. We noticed movement in your bedroom while vacation mode's on. Quick check, was that you?",
  },
  { file: "mom-call-you-1", voice: "TX3LPaxmHKxFdv7VOQHJ", text: "Nope. That's definitely my mom." }, // Liam
  { file: "mom-call-alfred-2", voice: ALFRED, phone: true, text: "Alright, I'll leave that alert open and keep watching. Talk soon." },
];

const MUSIC_PROMPT =
  "Calm, modern ambient tech background music for a product pitch video. Soft warm synth pads, " +
  "a gentle pulsing sonar-like ping, light minimal electronic beat that builds slightly toward " +
  "the end, hopeful and clean. Instrumental, no vocals.";
const MUSIC_LENGTH_MS = 36_000;

const toBuffer = async (audio: ReadableStream<Uint8Array>) =>
  Buffer.from(await new Response(audio).arrayBuffer());

const client = new ElevenLabsClient();
await mkdir(OUT_DIR, { recursive: true });
const which = process.argv[2] ?? "voice";

if (which === "voice" || which === "mom") {
  const lines = which === "mom" ? MOM_SCRIPT : SCRIPT;
  for (const [i, line] of lines.entries()) {
    const audio = await client.textToSpeech.convert(VOICE_ID, {
      text: line.text,
      modelId: VOICE_MODEL,
      // Request stitching keeps the tone consistent from one scene's line to the next.
      previousText: lines[i - 1]?.text,
      nextText: lines[i + 1]?.text,
      outputFormat: "mp3_44100_128",
    });
    await writeFile(new URL(`vo-${line.scene}.mp3`, OUT_DIR), await toBuffer(audio));
    console.log(`voice: vo-${line.scene}.mp3`);
  }
}

if (which === "calls") {
  for (const line of CALL_LINES) {
    const audio = await client.textToSpeech.convert(line.voice, {
      text: line.text,
      modelId: VOICE_MODEL,
      outputFormat: "mp3_44100_128",
      audioEffects: line.phone ? { filterPresetId: "phone" } : undefined,
    });
    await writeFile(new URL(`${line.file}.mp3`, OUT_DIR), await toBuffer(audio));
    console.log(`voice: ${line.file}.mp3`);
  }
}

if (which === "music") {
  const audio = await client.music.compose({
    prompt: MUSIC_PROMPT,
    musicLengthMs: MUSIC_LENGTH_MS,
    modelId: "music_v2_5",
    forceInstrumental: true,
  });
  await writeFile(new URL("music.mp3", OUT_DIR), await toBuffer(audio));
  console.log("music: music.mp3");
}
