import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

const Stat = ({ value, label, delay }: { readonly value: string; readonly label: string; readonly delay: number }) => {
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
        opacity: interpolate(frame, [start, start + 0.5 * fps], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
        translate: interpolate(frame, [start, start + 0.7 * fps], ["0px 50px", "0px 0px"], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.bezier(0.16, 1, 0.3, 1),
        }),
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
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <>
      <Interactive.Div
        name="Headline"
        style={{
          fontFamily: "Merriweather",
          fontWeight: 700,
          fontSize: 100,
          color: "#fafafa",
          letterSpacing: "-0.02em",
          marginBottom: 80,
          opacity: interpolate(frame, [0, 0.6 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        Private by design.
      </Interactive.Div>
      <div style={{ display: "flex", gap: 32, width: 1680 }}>
        <Stat value="0" label="cameras" delay={0.4} />
        <Stat value="0" label="seconds of audio recorded" delay={1.5} />
        <Stat value="100%" label="on your local network" delay={2.9} />
        <Stat value="$0" label="of new hardware" delay={4.2} />
      </div>
    </>
  );
};

export const Privacy = Interactive.create({
  Component: PrivacyInner,
  layout: "absolute-fill",
  schema: { ...Interactive.backgroundSchema },
});
