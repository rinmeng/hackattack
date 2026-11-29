import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

// The Ultrasense mark (app/icon.svg): a dot with three sonar arcs that draw in one by one.
export const Logo = ({ size }: { readonly size: number }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const draw = (delay: number) =>
    interpolate(frame, [delay, delay + 0.5 * fps], [1, 0], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    });

  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <rect width="32" height="32" rx="8" fill="#18181b" stroke="rgba(255,255,255,0.12)" strokeWidth="0.5" />
      <circle
        cx="10"
        cy="22"
        r="2.5"
        fill="#fafafa"
        opacity={interpolate(frame, [0, 0.3 * fps], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })}
      />
      {[
        { d: "M10 15.5a6.5 6.5 0 0 1 6.5 6.5", len: 11, opacity: 1, delay: 0.2 },
        { d: "M10 10a12 12 0 0 1 12 12", len: 19, opacity: 0.7, delay: 0.4 },
        { d: "M10 4.5a17.5 17.5 0 0 1 17.5 17.5", len: 28, opacity: 0.4, delay: 0.6 },
      ].map((arc) => (
        <path
          key={arc.d}
          d={arc.d}
          fill="none"
          stroke="#fafafa"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity={arc.opacity}
          strokeDasharray={arc.len}
          strokeDashoffset={arc.len * draw(arc.delay * fps)}
        />
      ))}
    </svg>
  );
};
