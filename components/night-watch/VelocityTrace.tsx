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
  /** Right edge of the plot (epoch ms). */
  now: number;
  kind: 'velocity' | 'level';
  className?: string;
}

const PAD = { left: 38, right: 8, top: 18, bottom: 18 };
const STRIP_PX = 5;
const GRID_MPS = 0.5;

/** Theme colours, read when drawing (never during render). */
function palette(el: HTMLElement) {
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
  };
}

function draw(canvas: HTMLCanvasElement, props: VelocityTraceProps) {
  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (
    canvas.width !== Math.round(width * dpr) ||
    canvas.height !== Math.round(height * dpr)
  ) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const c = palette(canvas);
  const plotW = width - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  if (plotW <= 0 || plotH <= 0) return;

  const { now, kind } = props;
  const visible = props.points.filter((p) => now - p.t <= TRACE_WINDOW_MS);
  let lo = -TRACE_RANGE_MPS;
  let hi = TRACE_RANGE_MPS;
  if (kind === 'level') {
    const values = visible.map((p) => p.v);
    lo = values.length ? Math.floor(Math.min(...values) - 3) : -80;
    hi = values.length ? Math.ceil(Math.max(...values) + 3) : -40;
  }
  const x = (t: number) => PAD.left + (1 - (now - t) / TRACE_WINDOW_MS) * plotW;
  const y = (v: number) =>
    PAD.top + ((hi - Math.max(lo, Math.min(hi, v))) / (hi - lo || 1)) * plotH;

  ctx.font = '10px ui-sans-serif, system-ui, sans-serif';
  ctx.lineWidth = 1;

  // Grid and y labels.
  ctx.strokeStyle = c.border;
  ctx.fillStyle = c.muted;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const ticks =
    kind === 'velocity'
      ? Array.from(
          { length: Math.round((2 * TRACE_RANGE_MPS) / GRID_MPS) + 1 },
          (_, i) => -TRACE_RANGE_MPS + i * GRID_MPS
        )
      : [lo, (lo + hi) / 2, hi];
  for (const v of ticks) {
    ctx.beginPath();
    ctx.moveTo(PAD.left, y(v));
    ctx.lineTo(PAD.left + plotW, y(v));
    ctx.stroke();
    ctx.fillText(
      kind === 'velocity' ? v.toFixed(1) : String(Math.round(v)),
      PAD.left - 4,
      y(v)
    );
  }
  if (kind === 'velocity') {
    ctx.strokeStyle = c.muted;
    ctx.beginPath();
    ctx.moveTo(PAD.left, y(0));
    ctx.lineTo(PAD.left + plotW, y(0));
    ctx.stroke();
  }

  // x labels every 2 s.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const seconds = TRACE_WINDOW_MS / 1000;
  for (let s = 0; s <= seconds; s += 2) {
    const px = PAD.left + (1 - s / seconds) * plotW;
    ctx.fillText(s === 0 ? 'now' : `-${s}s`, px, PAD.top + plotH + 4);
  }
  ctx.textAlign = 'left';
  ctx.fillText(kind === 'velocity' ? 'm/s (+ toward)' : 'level (dB)', 4, 3);
  ctx.textAlign = 'right';
  ctx.fillStyle = c.moving;
  ctx.fillText('▮ moving', width - PAD.right - 56, 3);
  ctx.fillStyle = c.alert;
  ctx.fillText('│ alert', width - PAD.right, 3);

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
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = c.moving;
  for (let i = 1; i < visible.length; i++) {
    if (!visible[i].moving) continue;
    const x0 = x(visible[i - 1].t);
    ctx.fillRect(x0, PAD.top, Math.max(1, x(visible[i].t) - x0), STRIP_PX);
  }
  ctx.globalAlpha = 1;

  // Alert markers.
  ctx.strokeStyle = c.alert;
  ctx.fillStyle = c.alert;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const left = now - TRACE_WINDOW_MS;
  for (const m of props.markers) {
    const end = Math.min(now, m.until ?? m.t);
    if (end < left || m.t > now) continue;
    // Shade the alert's duration, so a long event stays visible after its start
    // scrolls off.
    if (end > m.t) {
      ctx.globalAlpha = 0.12;
      ctx.fillRect(
        x(Math.max(m.t, left)),
        PAD.top,
        x(end) - x(Math.max(m.t, left)),
        plotH
      );
      ctx.globalAlpha = 1;
    }
    const start = Math.max(m.t, left);
    if (m.t >= left) {
      ctx.beginPath();
      ctx.moveTo(x(m.t), PAD.top);
      ctx.lineTo(x(m.t), PAD.top + plotH);
      ctx.stroke();
    }
    ctx.fillText(m.label, x(start) + 3, PAD.top + STRIP_PX + 3);
  }

  // The trace.
  ctx.strokeStyle = c.line;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  visible.forEach((p, i) =>
    i === 0 ? ctx.moveTo(x(p.t), y(p.v)) : ctx.lineTo(x(p.t), y(p.v))
  );
  ctx.stroke();
  ctx.restore();
}

/**
 * Scrolling 10 s trace in the style of feature/afterlife-sonar's VelocityTrace:
 * signed Doppler velocity (or level for passive-only devices), a "moving" strip and
 * red markers where an alert fired.
 */
export function VelocityTrace(props: VelocityTraceProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  // Redraws after every render; frames arrive several times a second, which also
  // picks up any change in size.
  useEffect(() => {
    if (ref.current) draw(ref.current, props);
  });

  return (
    <canvas
      ref={ref}
      role='img'
      aria-label={
        props.kind === 'velocity'
          ? 'Doppler velocity over the last 10 seconds, with alert markers'
          : 'Sound level over the last 10 seconds, with alert markers'
      }
      className={props.className ?? 'h-44 w-full'}
    />
  );
}
