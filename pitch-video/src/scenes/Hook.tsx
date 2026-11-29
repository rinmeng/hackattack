import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, Shockwave } from "../components/Fx";
import { PopText } from "../components/PopText";

// The phone drops in and lands at 0.5 s (impact sound and shake in PitchVideo.tsx).
const HookInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <Backdrop />
      <div style={{ position: "relative", display: "flex", justifyContent: "center", alignItems: "center", marginBottom: 64 }}>
        <Shockwave at={0.5} size={700} />
        <Interactive.Svg
          name="Phone"
          width={150}
          height={250}
          viewBox="0 0 150 250"
          style={{
            translate: interpolate(frame, [0, 0.5 * fps], ["0px -700px", "0px 0px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.55, 0, 0.9, 0.4),
            }),
            rotate: interpolate(frame, [0, 0.5 * fps], ["-24deg", "0deg"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            scale: interpolate(frame, [0.5 * fps, 0.6 * fps, 0.85 * fps], ["1 1", "1.14 0.84", "1 1"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          <rect x="4" y="4" width="142" height="242" rx="26" fill="#09090b" stroke="#fafafa" strokeWidth="6" />
          <rect x="55" y="20" width="40" height="8" rx="4" fill="#52525b" />
          <circle cx="75" cy="215" r="9" fill="none" stroke="#52525b" strokeWidth="4" />
        </Interactive.Svg>
      </div>
      <Interactive.Div
        name="Line 1"
        style={{
          fontFamily: "Merriweather",
          fontWeight: 700,
          fontSize: 92,
          color: "#fafafa",
          textAlign: "center",
          letterSpacing: "-0.02em",
        }}
      >
        <PopText text="There’s an old phone in your drawer." start={0.55} stagger={0.06} />
      </Interactive.Div>
      <Interactive.Div
        name="Line 2"
        style={{
          fontFamily: "Inter",
          fontWeight: 500,
          fontSize: 56,
          color: "#a1a1aa",
          textAlign: "center",
          marginTop: 28,
        }}
      >
        <PopText text="What if it could watch your home?" start={2.6} stagger={0.07} />
      </Interactive.Div>
    </>
  );
};

export const Hook = Interactive.create({
  Component: HookInner,
  layout: "absolute-fill",
  schema: { ...Interactive.backgroundSchema },
});
