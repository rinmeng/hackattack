import { Audio } from "@remotion/media";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { flip } from "@remotion/transitions/flip";
import { pushCut } from "@remotion/transitions/push-cut";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { Easing, interpolate, staticFile, useVideoConfig } from "remotion";
import { Shake } from "./components/Fx";
import { Alert } from "./scenes/Alert";
import { Call } from "./scenes/Call";
import { Hook } from "./scenes/Hook";
import { HowItWorks } from "./scenes/HowItWorks";
import { Outro } from "./scenes/Outro";
import { Privacy } from "./scenes/Privacy";
import { Problem } from "./scenes/Problem";
import { Reveal } from "./scenes/Reveal";

// Eight scenes joined by 15-frame transitions. Each transition overlaps two scenes, so the
// total is the sum of scene lengths minus 7 × 15 frames (see Root.tsx). Scenes start at
// frames 0, 155, 280, 430, 750, 940 (the Alfred call), 1685 and 1870; the transition sounds
// and the music's ducking below use those, and the music's beat (scripts/make-music.mts) too.
// Each scene is its voice line (public/audio/vo-*.mp3, made by `pnpm audio`) plus about 1.5 s.
// Sound effects are in public/audio/sfx/ (made by `pnpm sfx`).
export const PitchVideo = () => {
  const { fps, durationInFrames } = useVideoConfig();

  return (
    <>
      <Audio
        name="Music"
        src={staticFile("audio/music.mp3")}
        volume={(f) =>
          // Quieter during the Alfred call so the conversation is easy to follow.
          interpolate(f, [0, 1 * fps, 940, 960, 1665, 1685, durationInFrames - 2 * fps, durationInFrames], [0, 0.3, 0.3, 0.13, 0.13, 0.3, 0.3, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })
        }
      />

      {/* Sounds for the cuts between scenes (absolute frames). */}
      <Audio name="Whoosh: to Problem" src={staticFile("audio/sfx/whoosh.mp3")} from={148} volume={0.5} />
      <Audio name="Riser: to Reveal" src={staticFile("audio/sfx/riser.mp3")} from={244} volume={0.5} />
      <Audio name="Impact: Reveal" src={staticFile("audio/sfx/impact.mp3")} from={283} volume={0.85} />
      <Audio name="Whoosh: to How it works" src={staticFile("audio/sfx/whoosh.mp3")} from={423} volume={0.45} />
      <Audio name="Whoosh: to Alert" src={staticFile("audio/sfx/whoosh.mp3")} from={743} volume={0.45} />
      <Audio name="Whoosh: to Call" src={staticFile("audio/sfx/whoosh.mp3")} from={933} volume={0.45} />
      <Audio name="Whoosh: to Privacy" src={staticFile("audio/sfx/whoosh.mp3")} from={1678} volume={0.45} />
      <Audio name="Riser: to Outro" src={staticFile("audio/sfx/riser.mp3")} from={1834} volume={0.5} />
      <Audio name="Impact: Outro" src={staticFile("audio/sfx/impact.mp3")} from={1873} volume={0.9} />

      <TransitionSeries name="Scenes">
        <TransitionSeries.Sequence name="Hook" durationInFrames={170}>
          <Shake hits={[0.5]}>
            <Hook style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
          </Shake>
          <Audio name="Voice: hook" src={staticFile("audio/vo-hook.mp3")} from={0.4 * fps} />
          <Audio name="SFX: phone lands" src={staticFile("audio/sfx/impact.mp3")} from={0.47 * fps} volume={0.55} />
          <Audio name="SFX: line 2" src={staticFile("audio/sfx/whoosh.mp3")} from={2.45 * fps} volume={0.2} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: 15, easing: Easing.bezier(0.65, 0, 0.35, 1) })}
        />
        <TransitionSeries.Sequence name="Problem" durationInFrames={140}>
          <Shake hits={[0.3, 1.05]}>
            <Problem style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
          </Shake>
          <Audio name="Voice: problem" src={staticFile("audio/vo-problem.mp3")} from={0.4 * fps} />
          <Audio name="SFX: camera slam" src={staticFile("audio/sfx/impact.mp3")} from={0.27 * fps} volume={0.35} />
          <Audio name="SFX: glitch" src={staticFile("audio/sfx/glitch.mp3")} from={1.05 * fps} volume={0.55} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={pushCut({ cutProgress: 0.2, flashColor: "#fafafa", flashOpacity: 0.9, flashFrames: 4 })}
          timing={linearTiming({ durationInFrames: 15 })}
        />
        <TransitionSeries.Sequence name="Reveal" durationInFrames={165}>
          <Shake hits={[0.1]} strength={22}>
            <Reveal style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
          </Shake>
          <Audio name="Voice: reveal" src={staticFile("audio/vo-reveal.mp3")} from={0.4 * fps} />
          <Audio name="SFX: tagline ping" src={staticFile("audio/sfx/ping.mp3")} from={2 * fps} volume={0.45} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={wipe({ direction: "from-left" })}
          timing={linearTiming({ durationInFrames: 15, easing: Easing.bezier(0.65, 0, 0.35, 1) })}
        />
        <TransitionSeries.Sequence name="How it works" durationInFrames={335}>
          <Shake hits={[6.4]} strength={8}>
            <HowItWorks style={{ backgroundColor: "#09090b" }} />
          </Shake>
          <Audio name="Voice: how it works" src={staticFile("audio/vo-how-it-works.mp3")} from={0.4 * fps} />
          <Audio name="SFX: sonar ping" src={staticFile("audio/sfx/ping.mp3")} from={0.2 * fps} volume={0.35} />
          <Audio name="SFX: point 1" src={staticFile("audio/sfx/click.mp3")} from={0.6 * fps} volume={0.7} />
          <Audio name="SFX: point 2" src={staticFile("audio/sfx/click.mp3")} from={4.9 * fps} volume={0.7} />
          <Audio name="SFX: motion detected" src={staticFile("audio/sfx/pop-3.mp3")} from={6.4 * fps} volume={0.6} />
          <Audio name="SFX: point 3" src={staticFile("audio/sfx/click.mp3")} from={8.8 * fps} volume={0.7} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={slide({ direction: "from-bottom" })}
          timing={linearTiming({ durationInFrames: 15, easing: Easing.bezier(0.65, 0, 0.35, 1) })}
        />
        <TransitionSeries.Sequence name="Alert" durationInFrames={205}>
          <Shake hits={[0.5]} strength={12}>
            <Alert style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
          </Shake>
          <Audio name="Voice: alert" src={staticFile("audio/vo-alert.mp3")} from={0.4 * fps} />
          <Audio name="SFX: notification" src={staticFile("audio/sfx/chime.mp3")} from={0.4 * fps} volume={0.55} />
          <Audio name="SFX: press" src={staticFile("audio/sfx/click.mp3")} from={5.2 * fps} volume={1} />
          <Audio name="SFX: saved" src={staticFile("audio/sfx/pop-2.mp3")} from={5.6 * fps} volume={0.5} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={slide({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: 15, easing: Easing.bezier(0.65, 0, 0.35, 1) })}
        />
        <TransitionSeries.Sequence name="Alfred call" durationInFrames={760}>
          <Call style={{ backgroundColor: "#09090b" }} />
          <Audio name="Voice: call intro" src={staticFile("audio/call-intro.mp3")} from={0.3 * fps} />
          <Audio name="SFX: ring" src={staticFile("audio/sfx/ring.mp3")} from={4 * fps} volume={0.5} durationInFrames={1.8 * fps} />
          <Audio name="SFX: answer" src={staticFile("audio/sfx/click.mp3")} from={5.8 * fps} volume={1} />
          <Audio name="Voice: Alfred 1" src={staticFile("audio/call-alfred-1.mp3")} from={6 * fps} />
          <Audio name="Voice: you" src={staticFile("audio/call-you-1.mp3")} from={15.2 * fps} />
          <Audio name="Voice: Alfred 2" src={staticFile("audio/call-alfred-2.mp3")} from={18.6 * fps} />
          <Audio name="SFX: hang up" src={staticFile("audio/sfx/hangup.mp3")} from={23.4 * fps} volume={0.5} />
          <Audio name="SFX: logged" src={staticFile("audio/sfx/pop-3.mp3")} from={23.5 * fps} volume={0.5} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={flip({ direction: "from-right" })}
          timing={linearTiming({ durationInFrames: 15, easing: Easing.bezier(0.65, 0, 0.35, 1) })}
        />
        <TransitionSeries.Sequence name="Privacy" durationInFrames={200}>
          <Privacy style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
          <Audio name="Voice: privacy" src={staticFile("audio/vo-privacy.mp3")} from={0.4 * fps} />
          <Audio name="SFX: tile 1" src={staticFile("audio/sfx/pop-1.mp3")} from={0.4 * fps} volume={0.6} />
          <Audio name="SFX: tile 2" src={staticFile("audio/sfx/pop-2.mp3")} from={1.5 * fps} volume={0.6} />
          <Audio name="SFX: tile 3" src={staticFile("audio/sfx/pop-3.mp3")} from={2.9 * fps} volume={0.6} />
          <Audio name="SFX: tile 4" src={staticFile("audio/sfx/pop-4.mp3")} from={4.2 * fps} volume={0.6} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={pushCut({ cutProgress: 0.2, flashColor: "#fafafa", flashOpacity: 0.9, flashFrames: 4 })}
          timing={linearTiming({ durationInFrames: 15 })}
        />
        <TransitionSeries.Sequence name="Outro" durationInFrames={170}>
          <Shake hits={[0.1]} strength={22}>
            <Outro style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
          </Shake>
          <Audio name="Voice: outro" src={staticFile("audio/vo-outro.mp3")} from={0.4 * fps} />
          <Audio name="SFX: final ping" src={staticFile("audio/sfx/ping.mp3")} from={1.2 * fps} volume={0.4} />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </>
  );
};
