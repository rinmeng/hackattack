import { Audio } from "@remotion/media";
import { linearTiming, TransitionSeries } from "@remotion/transitions";
import { pushCut } from "@remotion/transitions/push-cut";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { Easing, interpolate, staticFile, useVideoConfig } from "remotion";
import { Shake } from "../components/Fx";
import { Alert, Match, Outro, Save, Sensor, VacationCall } from "./Scenes";

// A ~47 s vertical cut for sharing with friends: Ultrasense as a hallway "Mom radar", then
// Alfred's vacation-mode call. Six scenes joined by 10-frame transitions:
// 190 + 175 + 145 + 150 + 650 + 140 − 5 × 10 = 1400 frames.
// Scenes start at frames 0, 180, 345, 480, 620 (the call) and 1260.
// Voice lines: `pnpm audio mom` and `pnpm audio calls`.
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
          // Quieter during the Alfred call so the conversation is easy to follow.
          interpolate(f, [0, 0.5 * fps, 620, 640, 1250, 1270, durationInFrames - 1.5 * fps, durationInFrames], [0, 0.3, 0.3, 0.13, 0.13, 0.3, 0.3, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })
        }
      />
      <Audio name="Whoosh: to Sensor" src={staticFile("audio/sfx/whoosh.mp3")} from={175} volume={0.5} />
      <Audio name="Whoosh: to Alert" src={staticFile("audio/sfx/whoosh.mp3")} from={340} volume={0.45} />
      <Audio name="Whoosh: to Call" src={staticFile("audio/sfx/whoosh.mp3")} from={615} volume={0.45} />
      <Audio name="Riser: to Outro" src={staticFile("audio/sfx/riser.mp3")} from={1223} volume={0.5} />
      <Audio name="Impact: Outro" src={staticFile("audio/sfx/impact.mp3")} from={1262} volume={0.9} />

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
        <TransitionSeries.Transition presentation={slide({ direction: "from-right" })} timing={fast} />
        <TransitionSeries.Sequence name="Alfred call" durationInFrames={650}>
          <VacationCall style={{ backgroundColor: "#09090b" }} />
          <Audio name="Voice: call intro" src={staticFile("audio/mom-call-intro.mp3")} from={0.3 * fps} />
          <Audio name="SFX: ring" src={staticFile("audio/sfx/ring.mp3")} from={3.4 * fps} volume={0.5} durationInFrames={1.8 * fps} />
          <Audio name="SFX: answer" src={staticFile("audio/sfx/click.mp3")} from={5.2 * fps} volume={1} />
          <Audio name="Voice: Alfred 1" src={staticFile("audio/mom-call-alfred-1.mp3")} from={5.4 * fps} />
          <Audio name="Voice: you" src={staticFile("audio/mom-call-you-1.mp3")} from={12.5 * fps} />
          <Audio name="Voice: Alfred 2" src={staticFile("audio/mom-call-alfred-2.mp3")} from={15.1 * fps} />
          <Audio name="SFX: hang up" src={staticFile("audio/sfx/hangup.mp3")} from={19.6 * fps} volume={0.5} />
          <Audio name="SFX: logged" src={staticFile("audio/sfx/pop-3.mp3")} from={19.7 * fps} volume={0.5} />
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
