import { Audio } from "@remotion/media";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { interpolate, staticFile, useVideoConfig } from "remotion";
import { Alert } from "./scenes/Alert";
import { Hook } from "./scenes/Hook";
import { HowItWorks } from "./scenes/HowItWorks";
import { Outro } from "./scenes/Outro";
import { Privacy } from "./scenes/Privacy";
import { Problem } from "./scenes/Problem";
import { Reveal } from "./scenes/Reveal";

// Seven scenes joined by 0.5 s crossfades. Each crossfade overlaps two scenes,
// so the total is the sum of scene lengths minus 6 × 15 frames (see Root.tsx).
// Each scene is its voice line (public/audio/vo-*.mp3, made by `pnpm audio`) plus about 1.5 s.
export const PitchVideo = () => {
  const { fps, durationInFrames } = useVideoConfig();

  return (
    <>
      <Audio
        name="Music"
        src={staticFile("audio/music.mp3")}
        volume={(f) =>
          interpolate(f, [0, 1 * fps, durationInFrames - 2 * fps, durationInFrames], [0, 0.22, 0.22, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })
        }
      />
      <TransitionSeries name="Scenes">
        <TransitionSeries.Sequence name="Hook" durationInFrames={170}>
          <Hook style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
          <Audio name="Voice: hook" src={staticFile("audio/vo-hook.mp3")} from={0.4 * fps} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: 15 })} />
        <TransitionSeries.Sequence name="Problem" durationInFrames={140}>
          <Problem style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
          <Audio name="Voice: problem" src={staticFile("audio/vo-problem.mp3")} from={0.4 * fps} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: 15 })} />
        <TransitionSeries.Sequence name="Reveal" durationInFrames={165}>
          <Reveal style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
          <Audio name="Voice: reveal" src={staticFile("audio/vo-reveal.mp3")} from={0.4 * fps} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: 15 })} />
        <TransitionSeries.Sequence name="How it works" durationInFrames={335}>
          <HowItWorks style={{ backgroundColor: "#09090b" }} />
          <Audio name="Voice: how it works" src={staticFile("audio/vo-how-it-works.mp3")} from={0.4 * fps} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: 15 })} />
        <TransitionSeries.Sequence name="Alert" durationInFrames={205}>
          <Alert style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
          <Audio name="Voice: alert" src={staticFile("audio/vo-alert.mp3")} from={0.4 * fps} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: 15 })} />
        <TransitionSeries.Sequence name="Privacy" durationInFrames={200}>
          <Privacy style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
          <Audio name="Voice: privacy" src={staticFile("audio/vo-privacy.mp3")} from={0.4 * fps} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: 15 })} />
        <TransitionSeries.Sequence name="Outro" durationInFrames={170}>
          <Outro style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
          <Audio name="Voice: outro" src={staticFile("audio/vo-outro.mp3")} from={0.4 * fps} />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </>
  );
};
