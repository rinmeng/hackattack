import type { ReactNode } from "react";
import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, CountUp } from "../components/Fx";
import { PopText } from "../components/PopText";

// Each tile pops in on its spoken phrase (pop sounds in PitchVideo.tsx), and its number counts.
const Stat = ({ value, label, delay }: { readonly value: ReactNode; readonly label: string; readonly delay: number }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const start = delay * fps;

  return (
    <div
      style={{
        flex: 1,
        padding: "56px 40px",
        borderRadius: 32,
        backgroundColor: "#18181b",
        border: "2px solid rgba(255,255,255,0.1)",
        display: "flex",
        flexDirection: "column",
        gap: 16,
        opacity: interpolate(frame, [start, start + 0.15 * fps], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
        scale: `${interpolate(frame, [start, start + 0.4 * fps], [0.4, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.bezier(0.34, 1.56, 0.64, 1),
        })}`,
        rotate: `${interpolate(frame, [start, start + 0.4 * fps], [-8, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.bezier(0.34, 1.56, 0.64, 1),
        })}deg`,
      }}
    >
      <div style={{ fontFamily: "Merriweather", fontWeight: 900, fontSize: 120, color: "#fafafa", lineHeight: 1 }}>
        {value}
      </div>
      <div style={{ fontFamily: "Inter", fontWeight: 500, fontSize: 40, color: "#a1a1aa", lineHeight: 1.25 }}>
        {label}
      </div>
    </div>
  );
};

const PrivacyInner = () => {
  return (
    <>
      <Backdrop />
      <Interactive.Div
        name="Headline"
        style={{
          fontFamily: "Merriweather",
          fontWeight: 700,
          fontSize: 100,
          color: "#fafafa",
          letterSpacing: "-0.02em",
          marginBottom: 80,
        }}
      >
        <PopText text="Private by design." start={0} stagger={0.08} />
      </Interactive.Div>
      <div style={{ display: "flex", gap: 32, width: 1680 }}>
        <Stat value={<CountUp from={12} to={0} start={0.4} />} label="cameras" delay={0.4} />
        <Stat value={<CountUp from={60} to={0} start={1.5} />} label="seconds of audio recorded" delay={1.5} />
        <Stat value={<CountUp from={0} to={100} start={2.9} suffix="%" />} label="on your local network" delay={2.9} />
        <Stat value={<CountUp from={499} to={0} start={4.2} prefix="$" />} label="of new hardware" delay={4.2} />
      </div>
    </>
  );
};

export const Privacy = Interactive.create({
  Component: PrivacyInner,
  layout: "absolute-fill",
  schema: { ...Interactive.backgroundSchema },
});
