import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Logo } from "../components/Logo";

const RevealInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <Interactive.Div
        name="Logo"
        style={{
          marginBottom: 48,
          scale: interpolate(frame, [0, 0.8 * fps], [0.7, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.spring({ damping: 200 }),
            output: "perceptual-scale",
          }),
        }}
      >
        <Logo size={220} />
      </Interactive.Div>
      <Interactive.Div
        name="Wordmark"
        style={{
          fontFamily: "Merriweather",
          fontWeight: 900,
          fontSize: 168,
          color: "#fafafa",
          letterSpacing: "-0.03em",
          lineHeight: 1,
          opacity: interpolate(frame, [0.6 * fps, 1.2 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(frame, [0.6 * fps, 1.4 * fps], ["0px 40px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        Ultrasense
      </Interactive.Div>
      <Interactive.Div
        name="Tagline"
        style={{
          fontFamily: "Inter",
          fontWeight: 500,
          fontSize: 60,
          color: "#d4d4d8",
          marginTop: 40,
          opacity: interpolate(frame, [2 * fps, 2.6 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        Your old phone is now a sonar.
      </Interactive.Div>
      <Interactive.Div
        name="Category label"
        style={{
          fontFamily: "Geist Mono",
          fontWeight: 500,
          fontSize: 30,
          color: "#71717a",
          letterSpacing: "0.18em",
          marginTop: 36,
          opacity: interpolate(frame, [3.2 * fps, 3.8 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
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
