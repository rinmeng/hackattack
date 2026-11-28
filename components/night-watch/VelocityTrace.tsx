'use client';

import { useEffect, useRef } from 'react';

import { TRACE_RANGE_MPS, TRACE_WINDOW_MS } from '@/lib/night-watch/constants';

export interface TracePoint {
  /** Epoch ms. */
  t: number;
  /** m/s for 'velocity' (+ toward), dB for 'level'. */
  v: number;
  /** Draws the "moving" strip along the top for this point. */
  moving: boolean;
}

export interface TraceMarker {
  /** When the alert started (epoch ms). */
  t: number;
  /** When the activity behind it last continued; shaded from t to here. */
  until?: number;
  label: string;
}

interface VelocityTraceProps {
  points: TracePoint[];
  markers: TraceMarker[];
  /** Time of the newest point (epoch ms, on the sensor's clock). */
  now: number;
  kind: 'velocity' | 'level';
  className?: string;
}

const PAD = { left: 40, right: 10, top: 22, bottom: 20 };
const STRIP_PX = 4;
const GRID_MPS = 0.5;
/**
 * The plot runs this far behind the newest point, so frames (which arrive in small
 * batches) are already there when they scroll into view.
 */
const DISPLAY_DELAY_MS = 250;
/** Never extrapolate further than this past the newest point if frames stop. */
const MAX_EXTRAPOLATE_MS = 600;
/** Points averaged either side when smoothing the curve. */
const SMOOTH_RADIUS = 1;

interface Palette {
  fg: string;
  muted: string;
  border: string;
  line: string;
  moving: string;
  alert: string;
  font: string;
}

/** Theme colours, read when drawing (never during render). */
function palette(el: HTMLElement): Palette {
  const css = getComputedStyle(el);
  const v = (name: string, fallback: string) =>
    css.getPropertyValue(name).trim() || fallback;
  return {
    fg: v('--foreground', '#111'),
    muted: v('--muted-foreground', '#888'),
    border: v('--border', '#ddd'),
    line: v('--primary', '#111'),
    moving: v('--chart-2', '#3b82f6'),
    alert: v('--destructive', '#ef4444'),
    font: `11px ${css.fontFamily || 'ui-sans-serif, system-ui, sans-serif'}`,
  };
}

/** Light moving average so 10 Hz samples read as a curve, not a zigzag. */
function smooth(values: number[]): number[] {
  return values.map((_, i) => {
    let sum = 0;
    let n = 0;
    for (let j = i - SMOOTH_RADIUS; j <= i + SMOOTH_RADIUS; j++) {
      if (j < 0 || j >= values.length) continue;
      sum += values[j];
      n++;
    }
    return sum / n;
  });
}

function draw(
  canvas: HTMLCanvasElement,
  props: VelocityTraceProps,
  now: number,
  c: Palette
) {
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width === 0 || height === 0) return;
  const bw = Math.round(width * dpr);
  const bh = Math.round(height * dpr);
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const plotW = width - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  if (plotW <= 0 || plotH <= 0) return;

  const { kind } = props;
  const left = now - TRACE_WINDOW_MS;
  // Keep one point either side of the window so the curve reaches both edges.
  const visible = props.points.filter(
    (p) => p.t >= left - 1000 && p.t <= now + MAX_EXTRAPOLATE_MS
  );
  let lo = -TRACE_RANGE_MPS;
  let hi = TRACE_RANGE_MPS;
  if (kind === 'level') {
    const values = visible.map((p) => p.v);
    lo = values.length ? Math.floor(Math.min(...values) - 3) : -80;
    hi = values.length ? Math.ceil(Math.max(...values) + 3) : -40;
  }
  // Half-pixel offsets keep 1 px lines crisp.
  const x = (t: number) => PAD.left + (1 - (now - t) / TRACE_WINDOW_MS) * plotW;
  const y = (v: number) =>
    PAD.top + ((hi - Math.max(lo, Math.min(hi, v))) / (hi - lo || 1)) * plotH;
  const crisp = (v: number) => Math.round(v) + 0.5;

  ctx.font = c.font;
  ctx.lineWidth = 1;

  // Grid and y labels.
  const ticks =
    kind === 'velocity'
      ? Array.from(
          { length: Math.round((2 * TRACE_RANGE_MPS) / GRID_MPS) + 1 },
          (_, i) => -TRACE_RANGE_MPS + i * GRID_MPS
        )
      : [lo, (lo + hi) / 2, hi];
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const v of ticks) {
    const isZero = kind === 'velocity' && Math.abs(v) < 1e-9;
    ctx.strokeStyle = isZero ? c.muted : c.border;
    ctx.globalAlpha = isZero ? 0.8 : 0.6;
    ctx.beginPath();
    ctx.moveTo(PAD.left, crisp(y(v)));
    ctx.lineTo(PAD.left + plotW, crisp(y(v)));
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = c.muted;
    const text =
      kind === 'velocity'
        ? v > 0
          ? `+${v.toFixed(1)}`
          : v.toFixed(1)
        : String(Math.round(v));
    ctx.fillText(text, PAD.left - 6, y(v));
  }

  // x labels every 2 s, fixed to the window (not to the moving data).
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const seconds = TRACE_WINDOW_MS / 1000;
  for (let s = 0; s <= seconds; s += 2) {
    const px = PAD.left + (1 - s / seconds) * plotW;
    ctx.fillText(s === 0 ? 'now' : `-${s}s`, px, PAD.top + plotH + 5);
  }

  // Title and legend.
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = c.muted;
  ctx.fillText(kind === 'velocity' ? 'm/s  (+ toward, − away)' : 'level (dB)', 6, 14);
  ctx.textAlign = 'right';
  ctx.fillStyle = c.alert;
  ctx.fillText('▌alert', width - PAD.right, 14);
  ctx.fillStyle = c.moving;
  ctx.fillText('▌moving', width - PAD.right - 50, 14);

  if (visible.length === 0) {
    ctx.fillStyle = c.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Waiting for live frames…', PAD.left + plotW / 2, PAD.top + plotH / 2);
    return;
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(PAD.left, PAD.top, plotW, plotH);
  ctx.clip();

  // "Moving" strip along the top.
  ctx.fillStyle = c.moving;
  ctx.globalAlpha = 0.55;
  for (let i = 1; i < visible.length; i++) {
    if (!visible[i].moving) continue;
    const x0 = x(visible[i - 1].t);
    ctx.fillRect(x0, PAD.top, Math.max(1, x(visible[i].t) - x0), STRIP_PX);
  }
  ctx.globalAlpha = 1;

  // Alerts: shade the active span, line at the start, label.
  for (const m of props.markers) {
    const end = Math.min(now, m.until ?? m.t);
    if (end < left || m.t > now) continue;
    const from = Math.max(m.t, left);
    ctx.fillStyle = c.alert;
    if (end > from) {
      ctx.globalAlpha = 0.1;
      ctx.fillRect(x(from), PAD.top, x(end) - x(from), plotH);
    }
    ctx.globalAlpha = 1;
    if (m.t >= left) {
      ctx.strokeStyle = c.alert;
      ctx.beginPath();
      ctx.moveTo(crisp(x(m.t)), PAD.top);
      ctx.lineTo(crisp(x(m.t)), PAD.top + plotH);
      ctx.stroke();
    }
    ctx.font = `600 ${c.font}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(m.label, x(from) + 4, PAD.top + STRIP_PX + 4);
    ctx.font = c.font;
  }

  // The curve: smoothed values through midpoints (quadratic), with a soft fill to the
  // zero line (velocity) or the bottom (level).
  const values = smooth(visible.map((p) => p.v));
  const pts = visible.map((p, i) => ({ x: x(p.t), y: y(values[i]) }));
  const path = new Path2D();
  path.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2;
    const my = (pts[i].y + pts[i + 1].y) / 2;
    path.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  if (pts.length > 1) path.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);

  const base = kind === 'velocity' ? y(0) : PAD.top + plotH;
  const fill = new Path2D(path);
  fill.lineTo(pts[pts.length - 1].x, base);
  fill.lineTo(pts[0].x, base);
  fill.closePath();
  ctx.fillStyle = c.line;
  ctx.globalAlpha = 0.08;
  ctx.fill(fill);
  ctx.globalAlpha = 1;

  ctx.strokeStyle = c.line;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke(path);

  // Latest value dot at the right edge.
  const lastPt = pts[pts.length - 1];
  if (lastPt.x <= PAD.left + plotW + 1) {
    ctx.fillStyle = c.line;
    ctx.beginPath();
    ctx.arc(lastPt.x, lastPt.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Scrolling 10 s trace in the style of feature/afterlife-sonar's VelocityTrace:
 * signed Doppler velocity (or level for passive-only devices), a "moving" strip and
 * red alert spans. Animated with requestAnimationFrame so it scrolls smoothly between
 * frame batches; drawing only, all measuring happens elsewhere.
 */
export function VelocityTrace(props: VelocityTraceProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  // Latest props and when they arrived, read by the animation loop.
  const latest = useRef<{ props: VelocityTraceProps; at: number } | null>(null);

  useEffect(() => {
    latest.current = { props, at: performance.now() };
  });

  useEffect(() => {
    let frame = 0;
    let colors: Palette | null = null;
    let colorsAt = 0;
    const tick = (time: number) => {
      const canvas = ref.current;
      const current = latest.current;
      if (canvas && current) {
        // Re-read theme colours twice a second (cheap, and follows light/dark changes).
        if (!colors || time - colorsAt > 500) {
          colors = palette(canvas);
          colorsAt = time;
        }
        const elapsed = Math.min(time - current.at, MAX_EXTRAPOLATE_MS);
        draw(
          canvas,
          current.props,
          current.props.now + elapsed - DISPLAY_DELAY_MS,
          colors
        );
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <canvas
      ref={ref}
      role='img'
      aria-label={
        props.kind === 'velocity'
          ? 'Doppler velocity over the last 10 seconds, with alert spans'
          : 'Sound level over the last 10 seconds, with alert spans'
      }
      className={props.className ?? 'h-52 w-full'}
    />
  );
}
