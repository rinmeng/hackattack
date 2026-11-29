import type { CSSProperties } from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";

// Text whose words (or letters) spring in one after another: they rise, un-blur and
// overshoot slightly as they land. Animated per frame, so the pieces aren't separate
// layers in Studio; edit the `text`, `start` and `stagger` props instead.
export const PopText = ({
  text,
  start = 0,
  stagger = 0.06,
  by = "word",
  style,
}: {
  readonly text: string;
  /** Seconds into the scene when the first piece starts. */
  readonly start?: number;
  /** Seconds between pieces. */
  readonly stagger?: number;
  readonly by?: "word" | "letter";
  readonly style?: CSSProperties;
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pieces = by === "word" ? text.split(" ") : Array.from(text);

  return (
    <div style={style}>
      {pieces.map((piece, i) => {
        const p = spring({
          frame: frame - (start + i * stagger) * fps,
          fps,
          config: { damping: 11, stiffness: 160, mass: 0.7 },
        });
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              whiteSpace: "pre",
              marginRight: by === "word" && i < pieces.length - 1 ? "0.26em" : 0,
              opacity: Math.min(1, p * 1.8),
              translate: `0px ${(1 - p) * 70}px`,
              scale: `${0.55 + 0.45 * p}`,
              filter: `blur(${Math.max(0, (1 - p) * 10)}px)`,
            }}
          >
            {piece}
          </span>
        );
      })}
    </div>
  );
};
