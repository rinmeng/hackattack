import "./fonts";
import { Composition, Folder } from "remotion";
import { PitchVideo } from "./PitchVideo";
import { Alert } from "./scenes/Alert";
import { Hook } from "./scenes/Hook";
import { HowItWorks } from "./scenes/HowItWorks";
import { Outro } from "./scenes/Outro";
import { Privacy } from "./scenes/Privacy";
import { Problem } from "./scenes/Problem";
import { Reveal } from "./scenes/Reveal";

// 945 frames = (120 + 120 + 135 + 210 + 150 + 150 + 150) − 6 crossfades × 15 = 31.5 s
export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="UltrasensePitch"
        component={PitchVideo}
        durationInFrames={945}
        fps={30}
        width={1920}
        height={1080}
      />
      <Folder name="Scenes">
        <Composition
          id="Hook"
          component={Hook}
          durationInFrames={120}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{ style: { backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" } }}
        />
        <Composition
          id="Problem"
          component={Problem}
          durationInFrames={120}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{ style: { backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" } }}
        />
        <Composition
          id="Reveal"
          component={Reveal}
          durationInFrames={135}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{ style: { backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" } }}
        />
        <Composition
          id="HowItWorks"
          component={HowItWorks}
          durationInFrames={210}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{ style: { backgroundColor: "#09090b" } }}
        />
        <Composition
          id="Alert"
          component={Alert}
          durationInFrames={150}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{ style: { backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" } }}
        />
        <Composition
          id="Privacy"
          component={Privacy}
          durationInFrames={150}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{ style: { backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" } }}
        />
        <Composition
          id="Outro"
          component={Outro}
          durationInFrames={150}
          fps={30}
          width={1920}
          height={1080}
          defaultProps={{ style: { backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" } }}
        />
      </Folder>
    </>
  );
};
