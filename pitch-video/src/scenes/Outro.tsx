import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, Shockwave } from "../components/Fx";
import { Logo } from "../components/Logo";
import { PopText } from "../components/PopText";

// Opens on the flash cut and impact from PitchVideo.tsx.
const OutroInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <Backdrop glow="rgba(250,250,250,0.12)" />
      <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 40 }}>
        <Shockwave at={0.05} size={1700} style={{ left: "50%", top: "50%", translate: "-50% -50%" }} />
        <Interactive.Div
          name="Logo"
          style={{
            scale: interpolate(frame, [0, 0.4 * fps], [0.2, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.34, 1.56, 0.64, 1),
              output: "perceptual-scale",
            }),
          }}
        >
          <Logo size={150} />
        </Interactive.Div>
        <Interactive.Div
          name="Wordmark"
          style={{
            fontFamily: "Merriweather",
            fontWeight: 900,
            fontSize: 140,
            color: "#fafafa",
            letterSpacing: "-0.03em",
          }}
        >
          <PopText text="Ultrasense" by="letter" start={0.2} stagger={0.035} />
        </Interactive.Div>
      </div>
      <Interactive.Div
        name="Call to action"
        style={{
          fontFamily: "Inter",
          fontWeight: 600,
          fontSize: 64,
          color: "#fafafa",
          marginTop: 64,
        }}
      >
        <PopText text="Give the phone in your drawer a new job." start={1.2} stagger={0.06} />
      </Interactive.Div>
      <Interactive.Div
        name="How to start"
        style={{
          fontFamily: "Geist Mono",
          fontWeight: 400,
          fontSize: 36,
          color: "#71717a",
          marginTop: 32,
          opacity: interpolate(frame, [2.4 * fps, 3 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        Open the sensor page on any device · no app to install
      </Interactive.Div>
    </>
  );
};

export const Outro = Interactive.create({
  Component: OutroInner,
  layout: "absolute-fill",
  schema: { ...Interactive.backgroundSchema },
});
