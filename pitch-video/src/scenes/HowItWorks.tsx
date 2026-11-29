import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, Shockwave } from "../components/Fx";
import { SonarRings } from "../components/SonarRings";

const HowItWorksInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <Backdrop />
      {/* Left: a phone sending out sonar rings, with a person walking into range. */}
      <div
        style={{
          position: "absolute",
          left: 160,
          top: 140,
          width: 800,
          height: 800,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <SonarRings size={800} />
        <Shockwave at={6.4} size={760} color="#fbbf24" />
        <svg width={110} height={180} viewBox="0 0 110 180" style={{ position: "relative" }}>
          <rect x="4" y="4" width="102" height="172" rx="20" fill="#09090b" stroke="#fafafa" strokeWidth="6" />
          <rect x="40" y="16" width="30" height="6" rx="3" fill="#52525b" />
        </svg>
        <Interactive.Div
          name="Person"
          style={{
            position: "absolute",
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: "#fafafa",
            boxShadow: "0 0 60px rgba(250,250,250,0.5)",
            opacity: interpolate(frame, [4.9 * fps, 5.4 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [4.9 * fps, 7.2 * fps], ["360px -40px", "200px 60px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.42, 0, 0.58, 1),
            }),
          }}
        />
        <Interactive.Div
          name="Motion badge"
          style={{
            position: "absolute",
            top: 120,
            fontFamily: "Geist Mono",
            fontWeight: 500,
            fontSize: 30,
            color: "#09090b",
            backgroundColor: "#fafafa",
            padding: "12px 24px",
            borderRadius: 999,
            opacity: interpolate(frame, [6.4 * fps, 6.8 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            scale: interpolate(frame, [6.4 * fps, 6.75 * fps], [0.3, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.34, 1.56, 0.64, 1),
              output: "perceptual-scale",
            }),
          }}
        >
          MOTION · +0.4 m/s
        </Interactive.Div>
      </div>

      {/* Right: the explanation. */}
      <div
        style={{
          position: "absolute",
          left: 1020,
          right: 120,
          top: 0,
          bottom: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: 40,
        }}
      >
        <Interactive.Div
          name="Section label"
          style={{
            fontFamily: "Geist Mono",
            fontWeight: 500,
            fontSize: 30,
            color: "#71717a",
            letterSpacing: "0.18em",
            opacity: interpolate(frame, [0, 0.5 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          HOW IT WORKS
        </Interactive.Div>
        <Interactive.Div
          name="Headline"
          style={{
            fontFamily: "Merriweather",
            fontWeight: 700,
            fontSize: 84,
            lineHeight: 1.1,
            color: "#fafafa",
            letterSpacing: "-0.02em",
            opacity: interpolate(frame, [0.2 * fps, 0.8 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          It listens for echoes.
        </Interactive.Div>
        <Interactive.Div
          name="Point 1"
          style={{
            fontFamily: "Inter",
            fontWeight: 500,
            fontSize: 44,
            lineHeight: 1.3,
            color: "#d4d4d8",
            opacity: interpolate(frame, [0.6 * fps, 1.1 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [0.6 * fps, 1.2 * fps], ["120px 0px", "0px 0px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.34, 1.56, 0.64, 1),
            }),
          }}
        >
          Plays an inaudible 18–20.5 kHz tone
        </Interactive.Div>
        <Interactive.Div
          name="Point 2"
          style={{
            fontFamily: "Inter",
            fontWeight: 500,
            fontSize: 44,
            lineHeight: 1.3,
            color: "#d4d4d8",
            opacity: interpolate(frame, [4.9 * fps, 5.4 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [4.9 * fps, 5.5 * fps], ["120px 0px", "0px 0px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.34, 1.56, 0.64, 1),
            }),
          }}
        >
          Movement shifts the echo’s pitch: the Doppler effect
        </Interactive.Div>
        <Interactive.Div
          name="Point 3"
          style={{
            fontFamily: "Inter",
            fontWeight: 500,
            fontSize: 44,
            lineHeight: 1.3,
            color: "#d4d4d8",
            opacity: interpolate(frame, [8.8 * fps, 9.3 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [8.8 * fps, 9.4 * fps], ["120px 0px", "0px 0px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.34, 1.56, 0.64, 1),
            }),
          }}
        >
          Checked 50 times a second, in the dark
        </Interactive.Div>
      </div>
    </>
  );
};

export const HowItWorks = Interactive.create({
  Component: HowItWorksInner,
  layout: "absolute-fill",
  schema: { ...Interactive.backgroundSchema },
});
