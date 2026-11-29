import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { useVideoConfig } from "remotion";
import { Alert } from "./scenes/Alert";
import { Hook } from "./scenes/Hook";
import { HowItWorks } from "./scenes/HowItWorks";
import { Outro } from "./scenes/Outro";
import { Privacy } from "./scenes/Privacy";
import { Problem } from "./scenes/Problem";
import { Reveal } from "./scenes/Reveal";

// Seven scenes joined by 0.5 s crossfades. Each crossfade overlaps two scenes,
// so the total is the sum of scene lengths minus 6 × 15 frames (see Root.tsx).
export const PitchVideo = () => {
  const { fps } = useVideoConfig();

  return (
    <TransitionSeries name="Scenes">
      <TransitionSeries.Sequence name="Hook" durationInFrames={4 * fps}>
        <Hook style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: 15 })} />
      <TransitionSeries.Sequence name="Problem" durationInFrames={4 * fps}>
        <Problem style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: 15 })} />
      <TransitionSeries.Sequence name="Reveal" durationInFrames={4.5 * fps}>
        <Reveal style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: 15 })} />
      <TransitionSeries.Sequence name="How it works" durationInFrames={7 * fps}>
        <HowItWorks style={{ backgroundColor: "#09090b" }} />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: 15 })} />
      <TransitionSeries.Sequence name="Alert" durationInFrames={5 * fps}>
        <Alert style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: 15 })} />
      <TransitionSeries.Sequence name="Privacy" durationInFrames={5 * fps}>
        <Privacy style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={linearTiming({ durationInFrames: 15 })} />
      <TransitionSeries.Sequence name="Outro" durationInFrames={5 * fps}>
        <Outro style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
      </TransitionSeries.Sequence>
    </TransitionSeries>
  );
};
