import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop } from "../components/Fx";

// The bell rings for a moment after the card lands.
const Bell = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps - 0.4;
  const swing = t > 0 && t < 1.4 ? Math.sin(t * 28) * 22 * Math.exp(-t / 0.4) : 0;
  return (
    <svg width={48} height={48} viewBox="0 0 24 24" style={{ rotate: `${swing}deg`, transformOrigin: "50% 10%" }}>
      <path
        d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"
        fill="none"
        stroke="#fbbf24"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

// An amber ring that pulses around the card until "Not me" is pressed.
const AlertPulse = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const on = interpolate(frame, [0.6 * fps, 0.9 * fps, 5.2 * fps, 5.5 * fps], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const beat = (frame / fps) % 0.9;
  return (
    <div
      style={{
        position: "absolute",
        inset: -16 - beat * 30,
        borderRadius: 48 + beat * 20,
        border: "3px solid #fbbf24",
        opacity: on * (1 - beat / 0.9) * 0.8,
        pointerEvents: "none",
      }}
    />
  );
};

// The card slams up at 0.15 s (chime and shake in PitchVideo.tsx); "Not me" is pressed at 5.2 s.
const AlertInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <Backdrop glow="rgba(251,191,36,0.1)" />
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
          position: "relative",
          width: 1100,
          padding: 64,
          borderRadius: 36,
          backgroundColor: "#18181b",
          border: "2px solid rgba(255,255,255,0.1)",
          boxShadow: "0 30px 80px rgba(0,0,0,0.45)",
          display: "flex",
          flexDirection: "column",
          gap: 28,
          translate: interpolate(frame, [0.15 * fps, 0.5 * fps], ["0px 520px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.34, 1.56, 0.64, 1),
          }),
          rotate: interpolate(frame, [0.15 * fps, 0.6 * fps], ["-7deg", "0deg"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.34, 1.56, 0.64, 1),
          }),
        }}
      >
        <AlertPulse />
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <Bell />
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
              scale: interpolate(frame, [5.2 * fps, 5.3 * fps, 5.55 * fps], [1, 0.86, 1], {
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
          opacity: interpolate(frame, [5.6 * fps, 5.9 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          scale: interpolate(frame, [5.6 * fps, 5.95 * fps], [0.7, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.34, 1.56, 0.64, 1),
            output: "perceptual-scale",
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
