import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, Glitch } from "../components/Fx";
import { PopText } from "../components/PopText";

// The camera slams in at 0.3 s; the red slash cuts through it at 1.05 s with a glitch.
const ProblemInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <Backdrop glow="rgba(248,113,113,0.12)" />
      <Glitch at={1.05} duration={0.45} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Interactive.Svg
          name="Camera crossed out"
          width={220}
          height={220}
          viewBox="0 0 24 24"
          style={{
            marginBottom: 56,
            scale: interpolate(frame, [0, 0.3 * fps], [2.6, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.7, 0, 0.84, 0),
            }),
            opacity: interpolate(frame, [0, 0.12 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          {/* Video camera, drawn like lucide's camera icons. */}
          <path
            d="M15 10l4.55-2.28A1 1 0 0 1 21 8.62v6.76a1 1 0 0 1-1.45.9L15 14M5 18h8a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2z"
            fill="none"
            stroke="#d4d4d8"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M2 2l20 20"
            fill="none"
            stroke="#f87171"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="29"
            strokeDashoffset={interpolate(frame, [1.05 * fps, 1.2 * fps], [29, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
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
          }}
        >
          <PopText text="But a camera in every room?" start={0.15} stagger={0.06} />
        </Interactive.Div>
      </Glitch>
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
          opacity: interpolate(frame, [1.8 * fps, 2.4 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(frame, [1.8 * fps, 2.5 * fps], ["0px 30px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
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
