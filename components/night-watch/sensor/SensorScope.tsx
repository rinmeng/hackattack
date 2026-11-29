'use client';

import { useEffect, useMemo, useRef } from 'react';

import { Text } from '@/components/Text';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui';
import { ScopeScreen } from '@/components/night-watch/ScopeScreen';
import { VelocityTrace } from '@/components/night-watch/VelocityTrace';
import {
  GUARD_NOISE_Z,
  PROXIMITY_Z,
  SUSTAIN_FRAMES,
} from '@/lib/night-watch/sensor/detector';
import { scopePalette, withAlpha } from '@/lib/night-watch/scope-theme';
import type { NwLiveFrame, NwMode, NwSonarScope } from '@/lib/types';

interface SensorScopeProps {
  /** Last 10 s of frames, oldest first; sonar frames carry their spectrum. */
  history: NwLiveFrame[];
  mode: NwMode;
  alertTimes: number[];
  /** Detector internals, only known on the sensor itself. */
  echo?: { z: number; guardZ: number; calibrating: boolean } | null;
  /** Card title (default "Live view"), e.g. the room on the main brain. */
  title?: string;
  /** Shown under the title, e.g. the device name. */
  subtitle?: string;
  /** The sensor stopped or went offline: hold the plots still. */
  paused?: boolean;
}

/** Sizes the canvas backing store to its CSS size and returns a 2D context. */
function prepare(canvas: HTMLCanvasElement) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

/** Spectra kept for the ridgeline (about 3 s at 10 frames a second). */
const RIDGE_ROWS = 28;
const AXIS_PX = 16;
const TOP_PX = 18;

/**
 * Ridgeline waterfall: the newest spectrum at the front, older ones stacked behind it
 * as wireframe ridges. The still tone is the peak; motion widens its slopes (blue =
 * away on the left, pink = toward on the right).
 */
function drawSpectrum(canvas: HTMLCanvasElement, scopes: NwSonarScope[]) {
  const p = prepare(canvas);
  if (!p) return;
  const { ctx, w, h } = p;
  const c = scopePalette(canvas);
  const scope = scopes[scopes.length - 1];
  const n = scope.db.length;
  const peak = scope.db[scope.center];
  const floor = Math.max(Math.min(...scope.db), peak - 70);
  const norm = (db: number) => (Math.max(db, floor) - floor) / (peak - floor || 1);

  // Each ridge scaled to its own peak, so the tone stays the summit as levels drift.
  const rows = scopes
    .slice(-RIDGE_ROWS)
    .filter((s) => s.db.length === n)
    .map((s) => {
      const top = s.db[s.center];
      const low = Math.max(Math.min(...s.db), top - 70);
      return s.db.map((v) => (Math.max(v, low) - low) / (top - low || 1));
    });

  const bottom = h - AXIS_PX;
  const depthPx = (bottom - TOP_PX) * 0.45;
  const ampPx = (bottom - TOP_PX) * 0.6;
  const rowGap = depthPx / (RIDGE_ROWS - 1);

  // Oldest (back, top) to newest (front, bottom). Each ridge is filled with the card
  // colour first so it hides the ridges behind it.
  const count = rows.length;
  for (let r = 0; r < count; r++) {
    const age = count - 1 - r; // 0 = newest
    const depth = age / (RIDGE_ROWS - 1); // 0 front … 1 back
    const inset = depth * w * 0.06;
    const base = bottom - age * rowGap;
    const amp = ampPx * (1 - depth * 0.35);
    const xs = (i: number) => inset + (i / (n - 1)) * (w - 2 * inset);
    const row = rows[r];

    const path = new Path2D();
    path.moveTo(xs(0), base - row[0] * amp);
    for (let i = 1; i < n; i++) path.lineTo(xs(i), base - row[i] * amp);

    const fill = new Path2D(path);
    fill.lineTo(xs(n - 1), base + 1);
    fill.lineTo(xs(0), base + 1);
    fill.closePath();
    ctx.fillStyle = c.bg;
    ctx.fill(fill);

    const front = age === 0;
    ctx.strokeStyle = front ? c.strong : withAlpha(c.trace, 0.75 - depth * 0.6);
    ctx.lineWidth = front ? 1.5 : 1;
    ctx.lineJoin = 'round';
    ctx.stroke(path);
  }

  // Front ridge: colour the motion slopes and mark the peak.
  const front = rows[count - 1];
  const fx = (i: number) => (i / (n - 1)) * w;
  const fy = (i: number) => bottom - front[i] * ampPx;
  const slope = (from: number, to: number, color: string) => {
    if (to <= from) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx(from), fy(from));
    for (let i = from + 1; i <= to; i++) ctx.lineTo(fx(i), fy(i));
    ctx.stroke();
  };
  if (scope.left > scope.calLeft)
    slope(scope.center - scope.left, scope.center - scope.calLeft, c.away);
  if (scope.right > scope.calRight)
    slope(scope.center + scope.calRight, scope.center + scope.right, c.toward);
  ctx.fillStyle = c.strong;
  ctx.beginPath();
  ctx.arc(fx(scope.center), fy(scope.center), 3, 0, Math.PI * 2);
  ctx.fill();

  // SoundWave's 10% amplitude edge (-20 dB from the peak), on the front ridge.
  const edgeY = bottom - norm(peak - 20) * ampPx;
  ctx.strokeStyle = withAlpha(c.trace, 0.45);
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(0, Math.round(edgeY) + 0.5);
  ctx.lineTo(w, Math.round(edgeY) + 0.5);
  ctx.stroke();
  ctx.setLineDash([]);

  // Labels.
  ctx.font = c.font;
  ctx.fillStyle = c.text;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText('Sonar spectrum · last 3 s', 8, 13);
  ctx.textAlign = 'right';
  ctx.fillStyle = c.away;
  ctx.fillText('▌away', w - 56, 13);
  ctx.fillStyle = c.toward;
  ctx.fillText('▌toward', w - 8, 13);
  ctx.fillStyle = c.text;
  ctx.fillText('−20 dB', w - 8, edgeY - 3);

  ctx.textBaseline = 'bottom';
  const span = Math.round(scope.center * scope.hzPerBin);
  ctx.textAlign = 'left';
  ctx.fillText(`−${span} Hz`, 8, h - 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = c.strong;
  ctx.fillText(`${(scope.toneHz / 1000).toFixed(2)} kHz`, fx(scope.center), h - 2);
  ctx.fillStyle = c.text;
  ctx.textAlign = 'right';
  ctx.fillText(`+${span} Hz`, w - 8, h - 2);
}

/**
 * Live view of one sensor: the sonar ridgeline and a scrolling velocity trace. Used on
 * the sensor itself and, from relayed frames, on the main brain.
 */
export function SensorScope({
  history,
  mode,
  alertTimes,
  echo = null,
  title = 'Live view',
  subtitle,
  paused,
}: SensorScopeProps) {
  const spectrumRef = useRef<HTMLCanvasElement | null>(null);
  const frame = history.length > 0 ? history[history.length - 1] : null;
  const scopes = useMemo(
    () => history.flatMap((f) => (f.scope ? [f.scope] : [])),
    [history]
  );
  const sonar = mode === 'sonar' && scopes.length > 0;

  useEffect(() => {
    if (sonar && spectrumRef.current) drawSpectrum(spectrumRef.current, scopes);
  }, [sonar, scopes]);

  if (!frame) return null;

  // From the on-device detector: echo-energy velocity, gated against noise.
  const speed = Math.abs(frame.velocity);
  const noisy = (frame.noise ?? 0) > 0;
  const direction =
    noisy || speed < 0.05
      ? 'still'
      : frame.velocity > 0
        ? 'toward the device'
        : 'away from the device';

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {subtitle && <CardDescription>{subtitle}</CardDescription>}
      </CardHeader>
      <CardContent className='flex flex-col gap-3'>
        {sonar && (
          <>
            <ScopeScreen className='h-56 w-full'>
              <canvas
                ref={spectrumRef}
                className='block size-full'
                role='img'
                aria-label='Sonar spectrum around the tone'
              />
            </ScopeScreen>
            <Text variant='label' size='sm'>
              {noisy
                ? 'Noise, ignored (clap, talk or a knock)'
                : direction === 'still'
                  ? 'Still'
                  : `${frame.motion > 0 ? 'Moving' : 'Echo'} ${direction}, about ${speed.toFixed(2)} m/s`}
            </Text>
            {echo && (
              <Text variant='muted' size='xs' className='tabular-nums'>
                {echo.calibrating
                  ? 'Re-measuring the still sonar baseline: keep still…'
                  : `Echo z ${echo.z.toFixed(1)} (moving needs ${PROXIMITY_Z}+ for ${SUSTAIN_FRAMES} checks in a row) · noise z ${echo.guardZ.toFixed(1)} (ignored above ${GUARD_NOISE_Z})`}
              </Text>
            )}
          </>
        )}
        <VelocityTrace
          kind={sonar ? 'velocity' : 'level'}
          now={frame.t}
          points={history.map((f) => ({
            t: f.t,
            v: sonar ? f.velocity : f.rms,
            moving: f.motion > 0,
            noise: (f.noise ?? 0) > 0,
          }))}
          markers={alertTimes.map((t) => ({ t, label: 'ALERT' }))}
          variant='scope'
          paused={paused}
        />
      </CardContent>
    </Card>
  );
}
