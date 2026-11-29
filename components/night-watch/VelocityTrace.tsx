'use client';

import { useEffect, useRef } from 'react';

import { ScopeScreen } from '@/components/night-watch/ScopeScreen';
import { TRACE_RANGE_MPS, TRACE_WINDOW_MS } from '@/lib/night-watch/constants';
import { SCOPE, withAlpha } from '@/lib/night-watch/scope-theme';

export interface TracePoint {
  /** Epoch ms. */
  t: number;
  /** m/s for 'velocity' (+ toward), dB for 'level'. */
  v: number;
  /** Draws the "moving" strip along the top for this point. */
  moving: boolean;
  /** Sonar frames here were dropped as broadband noise (clap, talk): grey strip. */
  noise?: boolean;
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
  /**
   * Stop scrolling and hold the plot at `now` (the sensor is disconnected, so no
   * newer points will come). Without it the plot slides on and snaps back forever.
   */
  paused?: boolean;
  /** Time of the newest point (epoch ms, on the sensor's clock). */
  now: number;
  kind: 'velocity' | 'level';
  /** Width of the plot in time (default 10 s). */
  windowMs?: number;
  /**
   * How far behind the newest point the plot runs, so points that arrive in batches
   * are already there when they scroll into view (default 250 ms; use more than the
   * batch interval, e.g. 1.5 s for once-a-second data).
   */
  delayMs?: number;
  /** What the top strip marks (default: moving, in the motion colour). */
  strip?: { label: string; tone: 'moving' | 'alert' };
  /**
   * 'scope' draws an oscilloscope look (glowing trace, sweep, monospace labels) for a
   * dark `ScopeScreen`; 'plain' (default) follows the page theme.
   */
  variant?: 'plain' | 'scope';
  className?: string;
}

const PAD = { left: 40, right: 10, top: 22, bottom: 20 };
const STRIP_PX = 4;
const GRID_MPS = 0.5;
/** Default delay behind the newest point (see `delayMs`). */
const DEFAULT_DELAY_MS = 250;
/** How quickly the clock estimate follows new batches (0–1; small = steadier). */
const CLOCK_SMOOTHING = 0.08;
/** A clock jump bigger than this (sensor restarted, tab woke up) is taken at once. */
const CLOCK_RESET_MS = 2_000;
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
  scope: boolean;
}

/** Theme colours, read when drawing (never during render). */
function palette(el: HTMLElement, variant: 'plain' | 'scope'): Palette {
  if (variant === 'scope') {
    return {
      fg: SCOPE.trace,
      muted: SCOPE.text,
      border: SCOPE.grid,
      line: SCOPE.trace,
      moving: SCOPE.trace,
      alert: SCOPE.toward,
      font: SCOPE.font,
      scope: true,
    };
  }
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
    scope: false,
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
  const windowMs = props.windowMs ?? TRACE_WINDOW_MS;
  const left = now - windowMs;
  // Keep one point either side of the window so the curve reaches both edges.
  const visible = props.points.filter((p) => p.t >= left - 1000);
  let lo = -TRACE_RANGE_MPS;
  let hi = TRACE_RANGE_MPS;
  if (kind === 'level') {
    const values = visible.map((p) => p.v);
    lo = values.length ? Math.floor(Math.min(...values) - 3) : -80;
    hi = values.length ? Math.ceil(Math.max(...values) + 3) : -40;
  }
  // Half-pixel offsets keep 1 px lines crisp.
  const x = (t: number) => PAD.left + (1 - (now - t) / windowMs) * plotW;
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
    ctx.strokeStyle = isZero ? (c.scope ? SCOPE.gridStrong : c.muted) : c.border;
    ctx.globalAlpha = c.scope ? 1 : isZero ? 0.8 : 0.6;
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

  // x labels, fixed to the window (not to the moving data).
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const seconds = windowMs / 1000;
  const step = seconds <= 10 ? 2 : seconds <= 30 ? 5 : 10;
  for (let s = 0; s <= seconds; s += step) {
    const px = PAD.left + (1 - s / seconds) * plotW;
    ctx.fillText(s === 0 ? 'now' : `-${s}s`, px, PAD.top + plotH + 5);
    if (c.scope) {
      ctx.strokeStyle = c.border;
      ctx.beginPath();
      ctx.moveTo(crisp(px), PAD.top);
      ctx.lineTo(crisp(px), PAD.top + plotH);
      ctx.stroke();
    }
  }
  if (c.scope) {
    // Fine dot grid between the major lines.
    ctx.fillStyle = c.border;
    const dx = plotW / (seconds * 2);
    const dy = plotH / 8;
    for (let gx = PAD.left; gx <= PAD.left + plotW + 0.5; gx += dx) {
      for (let gy = PAD.top; gy <= PAD.top + plotH + 0.5; gy += dy) {
        ctx.fillRect(Math.round(gx), Math.round(gy), 1, 1);
      }
    }
  }

  // Title and legend.
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = c.muted;
  ctx.fillText(kind === 'velocity' ? 'm/s  (+ toward, − away)' : 'level (dB)', 6, 14);
  ctx.textAlign = 'right';
  ctx.fillStyle = c.alert;
  ctx.fillText('▌alert', width - PAD.right, 14);
  const stripColor = props.strip?.tone === 'alert' ? c.alert : c.moving;
  const stripLabel = props.strip?.label ?? 'moving';
  ctx.fillStyle = stripColor;
  ctx.fillText(`▌${stripLabel}`, width - PAD.right - 50, 14);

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
  ctx.fillStyle = stripColor;
  ctx.globalAlpha = 0.55;
  for (let i = 1; i < visible.length; i++) {
    if (!visible[i].moving) continue;
    const x0 = x(visible[i - 1].t);
    ctx.fillRect(x0, PAD.top, Math.max(1, x(visible[i].t) - x0), STRIP_PX);
  }
  // "Noise, ignored" strip just under it.
  ctx.fillStyle = c.muted;
  for (let i = 1; i < visible.length; i++) {
    if (!visible[i].noise) continue;
    const x0 = x(visible[i - 1].t);
    ctx.fillRect(x0, PAD.top + STRIP_PX + 1, Math.max(1, x(visible[i].t) - x0), STRIP_PX);
  }
  ctx.globalAlpha = 1;
  if (visible.some((p) => p.noise)) {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = c.muted;
    ctx.fillText('▌noise, ignored', width - PAD.right - 120, 14);
  }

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
  if (c.scope) {
    // Fade the fill from the curve's extremes to the baseline.
    const g = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + plotH);
    const mid = (base - PAD.top) / plotH;
    g.addColorStop(0, withAlpha(SCOPE.trace, 0.28));
    g.addColorStop(Math.max(0, Math.min(1, mid)), withAlpha(SCOPE.trace, 0));
    g.addColorStop(1, withAlpha(SCOPE.trace, kind === 'velocity' ? 0.28 : 0));
    ctx.fillStyle = g;
    ctx.fill(fill);

    // Sweep: a soft beam trailing the "now" edge.
    const sweepW = Math.min(80, plotW / 4);
    const edge = PAD.left + plotW;
    const sg = ctx.createLinearGradient(edge - sweepW, 0, edge, 0);
    sg.addColorStop(0, withAlpha(SCOPE.trace, 0));
    sg.addColorStop(1, withAlpha(SCOPE.trace, 0.12));
    ctx.fillStyle = sg;
    ctx.fillRect(edge - sweepW, PAD.top, sweepW, plotH);
  } else {
    ctx.fillStyle = c.line;
    ctx.globalAlpha = 0.08;
    ctx.fill(fill);
    ctx.globalAlpha = 1;
  }

  ctx.strokeStyle = c.line;
  ctx.lineWidth = c.scope ? 1.75 : 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (c.scope) {
    // Phosphor glow: a wide blurred pass under the sharp line.
    ctx.shadowColor = SCOPE.trace;
    ctx.shadowBlur = 10;
  }
  ctx.stroke(path);
  ctx.shadowBlur = 0;

  // Latest value dot at the right edge (with a pulsing ring on the scope).
  const lastPt = pts[pts.length - 1];
  if (lastPt.x <= PAD.left + plotW + 1) {
    if (c.scope) {
      const phase = (performance.now() % 1400) / 1400;
      ctx.strokeStyle = withAlpha(SCOPE.trace, 0.6 * (1 - phase));
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(lastPt.x, lastPt.y, 3 + phase * 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowColor = SCOPE.trace;
      ctx.shadowBlur = 8;
    }
    ctx.fillStyle = c.scope ? SCOPE.bright : c.line;
    ctx.beginPath();
    ctx.arc(lastPt.x, lastPt.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.restore();

  if (c.scope && lastPt.x <= PAD.left + plotW + 1) {
    // Value pill over the newest point, like a callout on an elevation chart.
    const v = visible[visible.length - 1].v;
    const label =
      kind === 'velocity'
        ? `${v > 0 ? '+' : ''}${v.toFixed(2)} m/s`
        : `${Math.round(v)} dB`;
    ctx.font = `600 ${SCOPE.font}`;
    const tw = ctx.measureText(label).width;
    const pw = tw + 12;
    const ph = 16;
    const px = Math.min(lastPt.x - pw / 2, PAD.left + plotW - pw);
    const above = lastPt.y - ph - 10 >= PAD.top;
    const py = above ? lastPt.y - ph - 10 : lastPt.y + 10;
    ctx.fillStyle = SCOPE.bg;
    ctx.strokeStyle = withAlpha(SCOPE.trace, 0.6);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, ph / 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = SCOPE.bright;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, px + pw / 2, py + ph / 2 + 0.5);
    ctx.font = c.font;
  }
}

/**
 * Scrolling 10 s trace in the style of feature/afterlife-sonar's VelocityTrace:
 * signed Doppler velocity (or level for passive-only devices), a "moving" strip and
 * red alert spans. Animated with requestAnimationFrame so it scrolls smoothly between
 * frame batches; drawing only, all measuring happens elsewhere.
 */
export function VelocityTrace(props: VelocityTraceProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const latest = useRef(props);
  /**
   * Estimated (sensor clock − page clock). Updated only when a newer point arrives, and
   * smoothed, so re-renders for other reasons never move the plot.
   */
  const clock = useRef<{ offset: number; lastNow: number } | null>(null);

  useEffect(() => {
    latest.current = props;
    if (props.paused) {
      // Re-sync from scratch when points start arriving again.
      clock.current = null;
      return;
    }
    const sample = props.now - performance.now();
    const c = clock.current;
    if (!c || Math.abs(sample - c.offset) > CLOCK_RESET_MS) {
      clock.current = { offset: sample, lastNow: props.now };
    } else if (props.now !== c.lastNow) {
      c.offset += (sample - c.offset) * CLOCK_SMOOTHING;
      c.lastNow = props.now;
    }
  });

  useEffect(() => {
    let frame = 0;
    let colors: Palette | null = null;
    let colorsAt = 0;
    const tick = (time: number) => {
      const canvas = ref.current;
      const c = clock.current;
      const paused = latest.current.paused ?? false;
      if (canvas && (c || paused)) {
        // Re-read theme colours twice a second (cheap, and follows light/dark changes).
        if (!colors || time - colorsAt > 500) {
          colors = palette(canvas, latest.current.variant ?? 'plain');
          colorsAt = time;
        }
        const props = latest.current;
        draw(
          canvas,
          props,
          paused || !c
            ? props.now
            : time + c.offset - (props.delayMs ?? DEFAULT_DELAY_MS),
          colors
        );
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const canvas = (
    <canvas
      ref={ref}
      role='img'
      aria-label={
        props.kind === 'velocity'
          ? 'Doppler velocity over time, with alert spans'
          : 'Sound level over time, with alert spans'
      }
      className={
        props.variant === 'scope' ? 'block size-full' : (props.className ?? 'h-52 w-full')
      }
    />
  );
  if (props.variant !== 'scope') return canvas;
  return <ScopeScreen className={props.className ?? 'h-52 w-full'}>{canvas}</ScopeScreen>;
}
