# Ultrasense pitch video

Videos for Ultrasense, made with [Remotion](https://www.remotion.dev): `UltrasensePitch`, a
~68 s 1080p pitch, and `MomRadar`, a ~47 s vertical cut for sharing. Both show off Alfred's
vacation-mode phone call. It's a standalone project with its own dependencies; the app in the
repo root doesn't use it.

## Commands

```console
pnpm install                                   # install dependencies
pnpm dev                                       # open Remotion Studio to preview and edit
pnpm exec remotion render UltrasensePitch out/ultrasense-pitch.mp4   # render the MP4
```

## Audio

The voiceover and music are committed in `public/audio/`, so rendering needs no API key.

- **Voiceover** (`vo-*.mp3`, one per scene): ElevenLabs text to speech. Edit the lines in
  `scripts/generate-audio.mts`, then run `pnpm audio`. It needs `ELEVENLABS_API_KEY` in
  `.env`; to get one, run `pnpm dlx @elevenlabs/cli@latest onboard init` in this folder.
  If a line gets longer, lengthen its scene in `src/PitchVideo.tsx` and `src/Root.tsx`.
  `pnpm audio mom` makes the Mom radar lines, and `pnpm audio calls` makes the Alfred
  vacation-call lines (Alfred is the Eric voice with ElevenLabs' phone filter).
- **Music** (`music.mp3`): synthesized locally by `pnpm music [seconds]`, so there's
  nothing to license. Its beat is timed to the scenes (see the top of
  `scripts/make-music.mts`). `pnpm audio music` generates music with ElevenLabs instead,
  which needs a paid ElevenLabs plan.
- **Sound effects** (`sfx/*.mp3`: whoosh, impact, riser, ping, pops, click, chime,
  glitch): synthesized locally by `pnpm sfx`. Where each one plays is in
  `src/PitchVideo.tsx`.

## License

Remotion is free for teams of up to 3; larger companies need a
[company license](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md).
ElevenLabs' free plan requires crediting ElevenLabs for commercial use.
