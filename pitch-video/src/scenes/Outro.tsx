import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Logo } from "../components/Logo";

const OutroInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
        <Logo size={150} />
        <Interactive.Div
          name="Wordmark"
          style={{
            fontFamily: "Merriweather",
            fontWeight: 900,
            fontSize: 140,
            color: "#fafafa",
            letterSpacing: "-0.03em",
            opacity: interpolate(frame, [0.3 * fps, 0.9 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [0.3 * fps, 1.1 * fps], ["-30px 0px", "0px 0px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.16, 1, 0.3, 1),
            }),
          }}
        >
          Ultrasense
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
          opacity: interpolate(frame, [1.2 * fps, 1.8 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        Give the phone in your drawer a new job.
      </Interactive.Div>
      <Interactive.Div
        name="How to start"
        style={{
          fontFamily: "Geist Mono",
          fontWeight: 400,
          fontSize: 36,
          color: "#71717a",
          marginTop: 32,
          opacity: interpolate(frame, [2 * fps, 2.6 * fps], [0, 1], {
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
