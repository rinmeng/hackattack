import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

const ProblemInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <Interactive.Svg
        name="Camera crossed out"
        width={220}
        height={220}
        viewBox="0 0 24 24"
        style={{
          marginBottom: 56,
          scale: interpolate(frame, [0, 0.8 * fps], [0.6, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.spring({ damping: 14 }),
            output: "perceptual-scale",
          }),
          opacity: interpolate(frame, [0, 0.4 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        {/* Video camera, drawn like lucide's camera icons. */}
        <path
          d="M15 10l4.55-2.28A1 1 0 0 1 21 8.62v6.76a1 1 0 0 1-1.45.9L15 14M5 18h8a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2z"
          fill="none"
          stroke="#a1a1aa"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M2 2l20 20"
          fill="none"
          stroke="#f87171"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeDasharray="29"
          strokeDashoffset={interpolate(frame, [0.8 * fps, 1.3 * fps], [29, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          })}
        />
      </Interactive.Svg>
      <Interactive.Div
        name="Headline"
        style={{
          fontFamily: "Merriweather",
          fontWeight: 700,
          fontSize: 96,
          color: "#fafafa",
          textAlign: "center",
          letterSpacing: "-0.02em",
          opacity: interpolate(frame, [0.2 * fps, 0.9 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        But a camera in every room?
      </Interactive.Div>
      <Interactive.Div
        name="Subline"
        style={{
          fontFamily: "Inter",
          fontWeight: 500,
          fontSize: 52,
          color: "#a1a1aa",
          textAlign: "center",
          marginTop: 28,
          maxWidth: 1400,
          opacity: interpolate(frame, [1.4 * fps, 2.1 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        Bedrooms, nurseries, bathrooms: some rooms should never be filmed.
      </Interactive.Div>
    </>
  );
};

export const Problem = Interactive.create({
  Component: ProblemInner,
  layout: "absolute-fill",
  schema: { ...Interactive.backgroundSchema },
});
