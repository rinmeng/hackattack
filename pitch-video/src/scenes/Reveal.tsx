import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, Shockwave } from "../components/Fx";
import { Logo } from "../components/Logo";
import { PopText } from "../components/PopText";

// Opens on the flash cut and impact from PitchVideo.tsx: the logo punches in with a shockwave.
const RevealInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <Backdrop glow="rgba(250,250,250,0.12)" />
      <div style={{ position: "relative", display: "flex", justifyContent: "center", alignItems: "center", marginBottom: 48 }}>
        <Shockwave at={0.05} size={1500} />
        <Interactive.Div
          name="Logo"
          style={{
            scale: interpolate(frame, [0, 0.4 * fps], [0.2, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.34, 1.56, 0.64, 1),
              output: "perceptual-scale",
            }),
            rotate: interpolate(frame, [0, 0.4 * fps], ["-20deg", "0deg"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.34, 1.56, 0.64, 1),
            }),
          }}
        >
          <Logo size={220} />
        </Interactive.Div>
      </div>
      <Interactive.Div
        name="Wordmark"
        style={{
          fontFamily: "Merriweather",
          fontWeight: 900,
          fontSize: 168,
          color: "#fafafa",
          letterSpacing: "-0.03em",
          lineHeight: 1,
        }}
      >
        <PopText text="Ultrasense" by="letter" start={0.35} stagger={0.04} />
      </Interactive.Div>
      <Interactive.Div
        name="Tagline"
        style={{
          fontFamily: "Inter",
          fontWeight: 500,
          fontSize: 60,
          color: "#d4d4d8",
          marginTop: 40,
        }}
      >
        <PopText text="Your old phone is now a sonar." start={2} stagger={0.07} />
      </Interactive.Div>
      <Interactive.Div
        name="Category label"
        style={{
          fontFamily: "Geist Mono",
          fontWeight: 500,
          fontSize: 30,
          color: "#71717a",
          marginTop: 36,
          opacity: interpolate(frame, [3.2 * fps, 3.8 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          letterSpacing: interpolate(frame, [3.2 * fps, 4 * fps], ["0.6em", "0.18em"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        CAMERA-FREE HOME SENSORS
      </Interactive.Div>
    </>
  );
};

export const Reveal = Interactive.create({
  Component: RevealInner,
  layout: "absolute-fill",
  schema: { ...Interactive.backgroundSchema },
});
