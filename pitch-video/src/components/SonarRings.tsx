import { useCurrentFrame, useVideoConfig } from "remotion";

// Rings that keep expanding out of the sensor. They're computed per frame,
// so they're not editable as separate layers in Studio.
export const SonarRings = ({
  size,
  count = 4,
  periodSeconds = 2,
}: {
  readonly size: number;
  readonly count?: number;
  readonly periodSeconds?: number;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const period = periodSeconds * fps;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{ position: "absolute", overflow: "visible" }}
    >
      {Array.from({ length: count }, (_, i) => {
        const progress = ((frame + (i * period) / count) % period) / period;
        return (
          <circle
            key={i}
            cx={size / 2}
            cy={size / 2}
            r={(size / 2) * (0.12 + progress * 0.88)}
            fill="none"
            stroke="#fafafa"
            strokeWidth={2}
            opacity={(1 - progress) * 0.55}
          />
        );
      })}
    </svg>
  );
};
