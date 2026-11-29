import { Audio } from "@remotion/media";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { pushCut } from "@remotion/transitions/push-cut";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { Easing, interpolate, staticFile, useVideoConfig } from "remotion";
import { Shake } from "../components/Fx";
import { Alert, Match, Outro, Save, Sensor } from "./Scenes";

// A ~25 s vertical cut for sharing with friends: Ultrasense as a hallway "Mom radar".
// Five scenes joined by 10-frame transitions: 190 + 175 + 145 + 150 + 140 − 4 × 10 = 760 frames.
// Scenes start at frames 0, 180, 345, 480 and 620. Voice lines: `pnpm audio mom`.
export const MomRadar = () => {
  const { fps, durationInFrames } = useVideoConfig();
  const fast = linearTiming({ durationInFrames: 10, easing: Easing.bezier(0.65, 0, 0.35, 1) });

  return (
    <>
      {/* The main track from its beat onward (it starts on the reveal at 9.33 s). */}
      <Audio
        name="Music"
        src={staticFile("audio/music.mp3")}
        trimBefore={280}
        volume={(f) =>
          interpolate(f, [0, 0.5 * fps, durationInFrames - 1.5 * fps, durationInFrames], [0, 0.3, 0.3, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })
        }
      />
      <Audio name="Whoosh: to Sensor" src={staticFile("audio/sfx/whoosh.mp3")} from={175} volume={0.5} />
      <Audio name="Whoosh: to Alert" src={staticFile("audio/sfx/whoosh.mp3")} from={340} volume={0.45} />
      <Audio name="Riser: to Outro" src={staticFile("audio/sfx/riser.mp3")} from={583} volume={0.5} />
      <Audio name="Impact: Outro" src={staticFile("audio/sfx/impact.mp3")} from={622} volume={0.9} />

      <TransitionSeries name="Scenes">
        <TransitionSeries.Sequence name="Match" durationInFrames={190}>
          <Shake hits={[3.2]} strength={24}>
            <Match style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
          </Shake>
          <Audio name="Voice: match" src={staticFile("audio/vo-mom-match.mp3")} from={0.3 * fps} />
          <Audio name="SFX: crosshair" src={staticFile("audio/sfx/impact.mp3")} from={0.35 * fps} volume={0.4} />
          <Audio name="SFX: Mom alarm" src={staticFile("audio/sfx/glitch.mp3")} from={3.2 * fps} volume={0.6} />
          <Audio name="SFX: Mom hit" src={staticFile("audio/sfx/impact.mp3")} from={3.2 * fps} volume={0.6} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={slide({ direction: "from-bottom" })} timing={fast} />
        <TransitionSeries.Sequence name="Sensor" durationInFrames={175}>
          <Sensor style={{ backgroundColor: "#09090b" }} />
          <Audio name="Voice: sensor" src={staticFile("audio/vo-mom-sensor.mp3")} from={0.3 * fps} />
          <Audio name="SFX: sonar" src={staticFile("audio/sfx/ping.mp3")} from={3.8 * fps} volume={0.55} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition presentation={wipe({ direction: "from-top" })} timing={fast} />
        <TransitionSeries.Sequence name="Alert" durationInFrames={145}>
          <Shake hits={[2.5]} strength={16}>
            <Alert style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
          </Shake>
          <Audio name="Voice: alert" src={staticFile("audio/vo-mom-alert.mp3")} from={0.3 * fps} />
          <Audio name="SFX: notification" src={staticFile("audio/sfx/chime.mp3")} from={2.5 * fps} volume={0.6} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={pushCut({ cutProgress: 0.2, flashColor: "#fafafa", flashOpacity: 0.6, flashFrames: 2 })}
          timing={fast}
        />
        <TransitionSeries.Sequence name="Save" durationInFrames={150}>
          <Shake hits={[2.9]} strength={14}>
            <Save style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
          </Shake>
          <Audio name="Voice: save" src={staticFile("audio/vo-mom-save.mp3")} from={0.3 * fps} />
          <Audio name="SFX: alt-tab" src={staticFile("audio/sfx/click.mp3")} from={0.3 * fps} volume={1} />
          <Audio name="SFX: homework" src={staticFile("audio/sfx/pop-2.mp3")} from={1.5 * fps} volume={0.55} />
          <Audio name="SFX: averted" src={staticFile("audio/sfx/pop-4.mp3")} from={2.9 * fps} volume={0.7} />
        </TransitionSeries.Sequence>
        <TransitionSeries.Transition
          presentation={pushCut({ cutProgress: 0.2, flashColor: "#fafafa", flashOpacity: 0.9, flashFrames: 3 })}
          timing={fast}
        />
        <TransitionSeries.Sequence name="Outro" durationInFrames={140}>
          <Shake hits={[0.1]} strength={22}>
            <Outro style={{ backgroundColor: "#09090b", flexDirection: "column", justifyContent: "center", alignItems: "center" }} />
          </Shake>
          <Audio name="Voice: outro" src={staticFile("audio/vo-mom-outro.mp3")} from={0.3 * fps} />
          <Audio name="SFX: final ping" src={staticFile("audio/sfx/ping.mp3")} from={1.3 * fps} volume={0.4} />
        </TransitionSeries.Sequence>
      </TransitionSeries>
    </>
  );
};
