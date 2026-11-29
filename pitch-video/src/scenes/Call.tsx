import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Caption, PhoneMock } from "../components/Call";
import { Backdrop } from "../components/Fx";
import { PopText } from "../components/PopText";

// Vacation mode: Alfred calls you. Voice lines (public/audio/call-*.mp3) play in PitchVideo.tsx at
// these times: narrator 0.3 s, ring 4.0 s, answer 5.8 s, Alfred 6.0 s, you 15.2 s, Alfred 18.6 s,
// hang-up 23.4 s.
const CallInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <Backdrop glow="rgba(74,222,128,0.1)" />
      <div style={{ position: "absolute", left: 120, top: 150, width: 1020, display: "flex", flexDirection: "column", gap: 12 }}>
        <Interactive.Div name="Away" style={{ fontFamily: "Inter", fontWeight: 600, fontSize: 56, color: "#a1a1aa" }}>
          <PopText text="Away from home?" start={0.3} stagger={0.07} />
        </Interactive.Div>
        <Interactive.Div name="Alfred calls you" style={{ fontFamily: "Merriweather", fontWeight: 900, fontSize: 100, color: "#4ade80", letterSpacing: "-0.02em" }}>
          <PopText text="Alfred calls you." start={3.9} stagger={0.08} />
        </Interactive.Div>
        <Interactive.Div
          name="Vacation mode label"
          style={{
            fontFamily: "Geist Mono",
            fontSize: 30,
            color: "#71717a",
            letterSpacing: "0.14em",
            opacity: interpolate(frame, [4.6 * fps, 5.2 * fps], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          }}
        >
          VACATION MODE · A REAL CONVERSATION, NOT A ROBOCALL
        </Interactive.Div>
      </div>
      <div style={{ position: "absolute", left: 120, top: 520 }}>
        <Caption
          width={1020}
          lines={[
            {
              who: "Alfred",
              text: "Hey, it's Alfred with Ultrasense. Sorry to bother you. We noticed movement in the living room while vacation mode's on. Quick check, are you safe right now?",
              start: 6,
              end: 15,
            },
            { who: "You", text: "Yeah, I'm fine. That was probably the cat.", start: 15.2, end: 18.3 },
            { who: "Alfred", text: "Gotcha. I'll treat that as a false alarm. Sensors stay on. Talk soon.", start: 18.6, end: 23.2 },
          ]}
        />
      </div>
      <Interactive.Div
        name="Logged note"
        style={{
          position: "absolute",
          left: 120,
          top: 880,
          fontFamily: "Geist Mono",
          fontSize: 34,
          color: "#4ade80",
          opacity: interpolate(frame, [23.5 * fps, 23.8 * fps], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
        }}
      >
        ✓ Answer logged on your dashboard
      </Interactive.Div>
      <Interactive.Div
        name="Phone"
        style={{
          position: "absolute",
          right: 150,
          top: 100,
          translate: interpolate(frame, [3.5 * fps, 4 * fps], ["700px 0px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.34, 1.56, 0.64, 1),
          }),
        }}
      >
        <PhoneMock width={420} ringAt={4} answerAt={5.8} endAt={23.4} />
      </Interactive.Div>
    </>
  );
};

export const Call = Interactive.create({
  Component: CallInner,
  layout: "absolute-fill",
  schema: { ...Interactive.backgroundSchema },
});
