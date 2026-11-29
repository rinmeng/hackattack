import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

const HookInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <Interactive.Svg
        name="Phone"
        width={150}
        height={250}
        viewBox="0 0 150 250"
        style={{
          marginBottom: 64,
          opacity: interpolate(frame, [0, 0.6 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          rotate: interpolate(frame, [0, 1.2 * fps], ["-14deg", "0deg"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.spring({ damping: 200 }),
          }),
        }}
      >
        <rect x="4" y="4" width="142" height="242" rx="26" fill="none" stroke="#fafafa" strokeWidth="6" />
        <rect x="55" y="20" width="40" height="8" rx="4" fill="#52525b" />
        <circle cx="75" cy="215" r="9" fill="none" stroke="#52525b" strokeWidth="4" />
      </Interactive.Svg>
      <Interactive.Div
        name="Line 1"
        style={{
          fontFamily: "Merriweather",
          fontWeight: 700,
          fontSize: 92,
          color: "#fafafa",
          textAlign: "center",
          letterSpacing: "-0.02em",
          opacity: interpolate(frame, [0.3 * fps, 1 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(frame, [0.3 * fps, 1.2 * fps], ["0px 40px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        There’s an old phone in your drawer.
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
          opacity: interpolate(frame, [1.6 * fps, 2.3 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(frame, [1.6 * fps, 2.5 * fps], ["0px 30px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        What if it could watch your home?
      </Interactive.Div>
    </>
  );
};

export const Hook = Interactive.create({
  Component: HookInner,
  layout: "absolute-fill",
  schema: { ...Interactive.backgroundSchema },
});
