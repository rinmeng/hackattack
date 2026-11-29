// Small per-frame effects that give the video its punch. They're computed every frame,
// so Studio shows them as plain layers; tune them through their props.
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, interpolate, random, useCurrentFrame, useVideoConfig } from "remotion";

/** Shakes its contents for a moment after each hit (seconds into the scene). */
export const Shake = ({
  hits,
  strength = 18,
  children,
}: {
  readonly hits: number[];
  readonly strength?: number;
  readonly children: ReactNode;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  let x = 0;
  let y = 0;
  let r = 0;
  for (const hit of hits) {
    const since = frame / fps - hit;
    if (since < 0 || since > 0.6) continue;
    const amount = strength * Math.exp(-since / 0.11);
    x += (random(`x-${frame}-${hit}`) - 0.5) * 2 * amount;
    y += (random(`y-${frame}-${hit}`) - 0.5) * 2 * amount;
    r += (random(`r-${frame}-${hit}`) - 0.5) * 0.06 * amount;
  }
  return <AbsoluteFill style={{ translate: `${x}px ${y}px`, rotate: `${r}deg` }}>{children}</AbsoluteFill>;
};

/** Rings that burst outward from a point at `at` seconds. */
export const Shockwave = ({
  at,
  size = 900,
  color = "#fafafa",
  style,
}: {
  readonly at: number;
  readonly size?: number;
  readonly color?: string;
  readonly style?: CSSProperties;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{ position: "absolute", pointerEvents: "none", overflow: "visible", ...style }}
    >
      {[0, 0.09, 0.18].map((delay, i) => {
        const p = interpolate(frame, [(at + delay) * fps, (at + delay + 0.9) * fps], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        if (p <= 0 || p >= 1) return null;
        const eased = 1 - (1 - p) ** 3;
        return (
          <circle
            key={i}
            cx={size / 2}
            cy={size / 2}
            r={(size / 2) * eased}
            fill="none"
            stroke={color}
            strokeWidth={(1 - p) * (10 - i * 3)}
            opacity={(1 - p) * (0.9 - i * 0.2)}
          />
        );
      })}
    </svg>
  );
};

/** RGB-split glitch with jitter and sliced frames, active from `at` for `duration` seconds. */
export const Glitch = ({
  at,
  duration = 0.4,
  children,
  style,
}: {
  readonly at: number;
  readonly duration?: number;
  readonly children: ReactNode;
  readonly style?: CSSProperties;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const since = frame / fps - at;
  const active = since >= 0 && since < duration && random(`on-${frame}`) > 0.15;
  const split = active ? 6 + random(`s-${frame}`) * 16 : 0;
  const top = random(`t-${frame}`) * 60;
  return (
    <div
      style={{
        ...style,
        textShadow: active ? `${split}px 0 #ff2d55, ${-split}px 0 #22d3ee` : undefined,
        translate: active ? `${(random(`j-${frame}`) - 0.5) * 40}px 0px` : undefined,
        clipPath: active && random(`c-${frame}`) > 0.5 ? `inset(${top}% 0 ${Math.max(0, 70 - top)}% 0)` : undefined,
      }}
    >
      {children}
    </div>
  );
};

/** A number that counts from `from` to `to`, starting at `start` seconds. */
export const CountUp = ({
  from,
  to,
  start,
  duration = 0.7,
  prefix = "",
  suffix = "",
}: {
  readonly from: number;
  readonly to: number;
  readonly start: number;
  readonly duration?: number;
  readonly prefix?: string;
  readonly suffix?: string;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const value = interpolate(frame, [start * fps, (start + duration) * fps], [from, to], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: (t) => 1 - (1 - t) ** 3,
  });
  return (
    <>
      {prefix}
      {Math.round(value)}
      {suffix}
    </>
  );
};

/** Drifting dot grid with a soft colored glow and a vignette, behind a scene's content. */
export const Backdrop = ({ glow = "rgba(250,250,250,0.07)" }: { readonly glow?: string }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill
        style={{
          backgroundImage: "radial-gradient(rgba(250,250,250,0.09) 1.5px, transparent 1.5px)",
          backgroundSize: "44px 44px",
          backgroundPosition: `${frame * 0.4}px ${frame * 0.25}px`,
        }}
      />
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 60% 55% at ${50 + Math.sin(frame / 70) * 8}% ${45 + Math.cos(frame / 90) * 6}%, ${glow}, transparent 70%)`,
        }}
      />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,0.75) 100%)" }} />
    </AbsoluteFill>
  );
};
