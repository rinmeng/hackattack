import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

const AlertInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <Interactive.Div
        name="Section label"
        style={{
          fontFamily: "Geist Mono",
          fontWeight: 500,
          fontSize: 30,
          color: "#71717a",
          letterSpacing: "0.18em",
          marginBottom: 48,
          opacity: interpolate(frame, [0, 0.5 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        ON YOUR DASHBOARD
      </Interactive.Div>
      <Interactive.Div
        name="Alert card"
        style={{
          width: 1100,
          padding: 64,
          borderRadius: 36,
          backgroundColor: "#18181b",
          border: "2px solid rgba(255,255,255,0.1)",
          boxShadow: "0 30px 80px rgba(0,0,0,0.45)",
          display: "flex",
          flexDirection: "column",
          gap: 28,
          translate: interpolate(frame, [0.2 * fps, 1 * fps], ["0px 80px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.spring({ damping: 200 }),
          }),
          opacity: interpolate(frame, [0.2 * fps, 0.6 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <svg width={48} height={48} viewBox="0 0 24 24">
            <path
              d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div style={{ fontFamily: "Inter", fontWeight: 600, fontSize: 44, color: "#fafafa", flex: 1 }}>
            Movement in the living room
          </div>
          <div style={{ fontFamily: "Geist Mono", fontSize: 36, color: "#71717a" }}>02:14</div>
        </div>
        <div style={{ fontFamily: "Merriweather", fontWeight: 700, fontSize: 96, color: "#fafafa" }}>
          Was this you?
        </div>
        <div style={{ display: "flex", gap: 24, marginTop: 12 }}>
          <div
            style={{
              fontFamily: "Inter",
              fontWeight: 600,
              fontSize: 44,
              color: "#fafafa",
              padding: "22px 48px",
              borderRadius: 18,
              border: "2px solid rgba(255,255,255,0.2)",
            }}
          >
            Yes, me
          </div>
          <Interactive.Div
            name="Not me button"
            style={{
              fontFamily: "Inter",
              fontWeight: 600,
              fontSize: 44,
              color: "#09090b",
              backgroundColor: "#fafafa",
              padding: "22px 48px",
              borderRadius: 18,
              scale: interpolate(frame, [2.4 * fps, 2.55 * fps, 2.8 * fps], [1, 0.92, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                output: "perceptual-scale",
              }),
            }}
          >
            Not me
          </Interactive.Div>
        </div>
      </Interactive.Div>
      <Interactive.Div
        name="Saved note"
        style={{
          fontFamily: "Inter",
          fontWeight: 500,
          fontSize: 44,
          color: "#a1a1aa",
          marginTop: 48,
          opacity: interpolate(frame, [2.8 * fps, 3.3 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        Every answer is saved to a log you can look back on.
      </Interactive.Div>
    </>
  );
};

export const Alert = Interactive.create({
  Component: AlertInner,
  layout: "absolute-fill",
  schema: { ...Interactive.backgroundSchema },
});
