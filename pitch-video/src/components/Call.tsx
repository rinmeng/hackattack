// A phone receiving Ultrasense's vacation-mode call from Alfred, and live captions for the
// conversation. Animated per frame; tune them through their props. Times are seconds.
import { interpolate, random, useCurrentFrame, useVideoConfig } from "remotion";
import { Logo } from "./Logo";

const PhoneIcon = ({ size, rotate = 0 }: { readonly size: number; readonly rotate?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ rotate: `${rotate}deg` }}>
    <path
      d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"
      fill="#fafafa"
    />
  </svg>
);

export const PhoneMock = ({
  width = 440,
  ringAt,
  answerAt,
  endAt,
}: {
  readonly width?: number;
  readonly ringAt: number;
  readonly answerAt: number;
  readonly endAt: number;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const ringing = t >= ringAt && t < answerAt;
  const connected = t >= answerAt && t < endAt;
  const ended = t >= endAt;
  const elapsed = Math.max(0, Math.floor(Math.min(t, endAt) - answerAt));
  const status = ringing
    ? "Incoming call…"
    : connected || ended
      ? `${ended ? "Call ended · " : ""}0:${String(elapsed).padStart(2, "0")}`
      : "";
  const u = width / 440; // everything below is drawn for a 440 px wide phone

  return (
    <div
      style={{
        width,
        height: width * 2.05,
        borderRadius: 64 * u,
        backgroundColor: "#0a0a0c",
        border: `${10 * u}px solid #3f3f46`,
        boxShadow: "0 40px 120px rgba(0,0,0,0.6)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: `${70 * u}px ${30 * u}px ${60 * u}px`,
        // The phone buzzes while it rings.
        rotate: ringing && frame % 4 < 2 ? `${(random(`buzz-${frame}`) - 0.5) * 5}deg` : "0deg",
      }}
    >
      <div style={{ fontFamily: "Geist Mono", fontSize: 20 * u, color: "#71717a", letterSpacing: "0.16em" }}>
        ULTRASENSE · VACATION MODE
      </div>
      <div style={{ position: "relative", marginTop: 90 * u, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {ringing &&
          [0, 0.5].map((offset) => {
            const p = ((t - ringAt + offset) % 1) / 1;
            return (
              <div
                key={offset}
                style={{
                  position: "absolute",
                  width: 170 * u,
                  height: 170 * u,
                  borderRadius: "50%",
                  border: `${3 * u}px solid #4ade80`,
                  scale: `${1 + p * 0.9}`,
                  opacity: 1 - p,
                }}
              />
            );
          })}
        <Logo size={170 * u} />
      </div>
      <div style={{ fontFamily: "Merriweather", fontWeight: 900, fontSize: 64 * u, color: "#fafafa", marginTop: 40 * u }}>
        Alfred
      </div>
      <div style={{ fontFamily: "Inter", fontWeight: 500, fontSize: 30 * u, color: ended ? "#f87171" : "#a1a1aa", marginTop: 10 * u }}>
        {status}
      </div>
      {/* Live audio bars while the call is connected. */}
      <div style={{ display: "flex", gap: 8 * u, alignItems: "center", height: 80 * u, marginTop: 40 * u, opacity: connected ? 1 : 0 }}>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <div
            key={i}
            style={{
              width: 12 * u,
              borderRadius: 6 * u,
              backgroundColor: "#4ade80",
              height: (14 + random(`bar-${Math.floor(frame / 2)}-${i}`) * 66) * u,
            }}
          />
        ))}
      </div>
      <div style={{ flex: 1 }} />
      <div style={{ display: "flex", gap: 90 * u, opacity: ended ? 0.3 : 1 }}>
        <div style={{ width: 110 * u, height: 110 * u, borderRadius: "50%", backgroundColor: "#ef4444", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <PhoneIcon size={52 * u} rotate={135} />
        </div>
        {!connected && !ended && (
          <div
            style={{
              width: 110 * u,
              height: 110 * u,
              borderRadius: "50%",
              backgroundColor: "#22c55e",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              scale: ringing ? `${1 + 0.08 * Math.sin(t * 14)}` : "1",
            }}
          >
            <PhoneIcon size={52 * u} />
          </div>
        )}
      </div>
    </div>
  );
};

export type CaptionLine = {
  readonly who: "Alfred" | "You";
  readonly text: string;
  /** When the speaker starts and stops talking, in seconds. */
  readonly start: number;
  readonly end: number;
};

/** Shows the current line as a speech bubble; its words light up as they're spoken. */
export const Caption = ({ lines, fontSize = 44, width }: { readonly lines: CaptionLine[]; readonly fontSize?: number; readonly width: number }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const line = [...lines].reverse().find((l) => t >= l.start);
  if (!line) return null;
  const words = line.text.split(" ");
  const spoken = interpolate(t, [line.start, line.end], [0, words.length], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const pop = interpolate(t, [line.start, line.start + 0.25], [0.6, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2,
  });
  const alfred = line.who === "Alfred";

  return (
    <div style={{ width, display: "flex", flexDirection: "column", alignItems: alfred ? "flex-start" : "flex-end" }}>
      <div
        style={{
          fontFamily: "Geist Mono",
          fontWeight: 500,
          fontSize: fontSize * 0.6,
          letterSpacing: "0.16em",
          color: alfred ? "#4ade80" : "#22d3ee",
          marginBottom: 14,
        }}
      >
        {alfred ? "ALFRED · ULTRASENSE" : "YOU"}
      </div>
      <div
        style={{
          maxWidth: width,
          padding: `${fontSize * 0.6}px ${fontSize * 0.8}px`,
          borderRadius: fontSize * 0.7,
          borderBottomLeftRadius: alfred ? 8 : fontSize * 0.7,
          borderBottomRightRadius: alfred ? fontSize * 0.7 : 8,
          backgroundColor: alfred ? "#18181b" : "#155e75",
          border: `2px solid ${alfred ? "rgba(74,222,128,0.4)" : "rgba(34,211,238,0.5)"}`,
          fontFamily: "Inter",
          fontWeight: 600,
          fontSize,
          lineHeight: 1.3,
          scale: `${pop}`,
          transformOrigin: alfred ? "0% 100%" : "100% 100%",
        }}
      >
        {words.map((word, i) => (
          <span key={i} style={{ color: i < spoken ? "#fafafa" : "rgba(250,250,250,0.28)" }}>
            {word}
            {i < words.length - 1 ? " " : ""}
          </span>
        ))}
      </div>
    </div>
  );
};
