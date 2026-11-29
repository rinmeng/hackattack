import "./fonts";
import { Composition, Folder } from "remotion";
import { MomRadar } from "./mom-radar/MomRadar";
import { PitchVideo } from "./PitchVideo";
import { Alert } from "./scenes/Alert";
import { Call } from "./scenes/Call";
import { Hook } from "./scenes/Hook";
import { HowItWorks } from "./scenes/HowItWorks";
import { Outro } from "./scenes/Outro";
import { Privacy } from "./scenes/Privacy";
import { Problem } from "./scenes/Problem";
import { Reveal } from "./scenes/Reveal";

// 2040 frames = (170 + 140 + 165 + 335 + 205 + 760 + 200 + 170) − 7 transitions × 15 = 68 s
export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="UltrasensePitch"
        component={PitchVideo}
        durationInFrames={2040}
        fps={30}
        width={1920}
        height={1080}
      />
      {/* Vertical cut for sharing: Ultrasense as a hallway "Mom radar". 1400 frames ≈ 46.7 s */}
      <Composition
        id="MomRadar"
        component={MomRadar}
        durationInFrames={1400}
        fps={30}
        width={1080}
        height={1920}
      />
      <Folder name="Scenes">
        <Composition
          id="Hook"
          component={Hook}
          durationInFrames={170}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{ style: { backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" } }}
        />
        <Composition
          id="Problem"
          component={Problem}
          durationInFrames={140}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{ style: { backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" } }}
        />
        <Composition
          id="Reveal"
          component={Reveal}
          durationInFrames={165}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{ style: { backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" } }}
        />
        <Composition
          id="HowItWorks"
          component={HowItWorks}
          durationInFrames={335}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{ style: { backgroundColor: "#09090b" } }}
        />
        <Composition
          id="Alert"
          component={Alert}
          durationInFrames={205}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{ style: { backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" } }}
        />
        <Composition
          id="Call"
          component={Call}
          durationInFrames={760}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{ style: { backgroundColor: "#09090b" } }}
        />
        <Composition
          id="Privacy"
          component={Privacy}
          durationInFrames={200}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{ style: { backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" } }}
        />
        <Composition
          id="Outro"
          component={Outro}
          durationInFrames={170}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{ style: { backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" } }}
        />
      </Folder>
    </>
  );
};
