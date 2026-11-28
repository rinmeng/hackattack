'use client';

import { useEffect, useRef } from 'react';

import { Text } from '@/components/Text';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui';
import { VelocityTrace } from '@/components/night-watch/VelocityTrace';
import { dopplerSpeed } from '@/lib/night-watch/sensor/sonar';
import type { NwFrame, NwLiveFrame, NwMode, NwSonarScope } from '@/lib/types';

interface SensorScopeProps {
  scope: NwSonarScope | null;
  frame: NwFrame | null;
  mode: NwMode;
  history: NwLiveFrame[];
  alertTimes: number[];
}

/** Theme colours, read when drawing (never during render). */
function palette(el: HTMLElement) {
  const css = getComputedStyle(el);
  const v = (name: string, fallback: string) =>
    css.getPropertyValue(name).trim() || fallback;
  return {
    fg: v('--foreground', '#111'),
    muted: v('--muted-foreground', '#888'),
    border: v('--border', '#ddd'),
    away: v('--chart-2', '#3b82f6'),
    toward: v('--destructive', '#ef4444'),
  };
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

function drawSpectrum(canvas: HTMLCanvasElement, scope: NwSonarScope) {
  const p = prepare(canvas);
  if (!p) return;
  const { ctx, w, h } = p;
  const c = palette(canvas);
  const n = scope.db.length;
  const peak = scope.db[scope.center];
  const floor = Math.max(Math.min(...scope.db), peak - 70);
  const y = (db: number) =>
    h - 14 - ((Math.max(db, floor) - floor) / (peak - floor || 1)) * (h - 24);
  const bw = w / n;
  const x = (i: number) => i * bw;

  // Calibration spread (the still tone's own width).
  ctx.fillStyle = c.border;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(
    x(scope.center - scope.calLeft),
    0,
    bw * (scope.calLeft + scope.calRight + 1),
    h - 14
  );
  // Current spread beyond calibration: left = moving away, right = moving toward.
  ctx.globalAlpha = 0.35;
  if (scope.left > scope.calLeft) {
    ctx.fillStyle = c.away;
    ctx.fillRect(
      x(scope.center - scope.left),
      0,
      bw * (scope.left - scope.calLeft),
      h - 14
    );
  }
  if (scope.right > scope.calRight) {
    ctx.fillStyle = c.toward;
    ctx.fillRect(
      x(scope.center + scope.calRight + 1),
      0,
      bw * (scope.right - scope.calRight),
      h - 14
    );
  }
  ctx.globalAlpha = 1;

  // Spectrum bars.
  for (let i = 0; i < n; i++) {
    const top = y(scope.db[i]);
    ctx.fillStyle =
      i === scope.center
        ? c.fg
        : i < scope.center - scope.calLeft && i >= scope.center - scope.left
          ? c.away
          : i > scope.center + scope.calRight && i <= scope.center + scope.right
            ? c.toward
            : c.muted;
    ctx.fillRect(x(i) + 0.5, top, Math.max(1, bw - 1), h - 14 - top);
  }

  // SoundWave's 10% amplitude edge (-20 dB from the peak).
  ctx.strokeStyle = c.fg;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(0, y(peak - 20));
  ctx.lineTo(w, y(peak - 20));
  ctx.stroke();
  ctx.setLineDash([]);

  // Axis labels.
  ctx.fillStyle = c.muted;
  ctx.font = '10px ui-sans-serif, system-ui';
  ctx.textBaseline = 'bottom';
  const span = Math.round(scope.center * scope.hzPerBin);
  ctx.textAlign = 'left';
  ctx.fillText(`−${span} Hz`, 2, h);
  ctx.textAlign = 'center';
  ctx.fillText(`${(scope.toneHz / 1000).toFixed(2)} kHz`, x(scope.center) + bw / 2, h);
  ctx.textAlign = 'right';
  ctx.fillText(`+${span} Hz`, w - 2, h);
}

/** Live, local-only view: sonar tone spread and a scrolling velocity trace. */
export function SensorScope({
  scope,
  frame,
  mode,
  history,
  alertTimes,
}: SensorScopeProps) {
  const spectrumRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (scope && spectrumRef.current) drawSpectrum(spectrumRef.current, scope);
  }, [scope]);

  if (!frame) return null;

  const sonar = mode === 'sonar' && scope !== null;
  const shift = scope
    ? Math.max(scope.left - scope.calLeft, scope.right - scope.calRight, 0) *
      scope.hzPerBin
    : 0;
  const speed = scope ? dopplerSpeed(shift, scope.toneHz) : 0;
  const direction =
    !scope || shift === 0
      ? 'still'
      : scope.right - scope.calRight >= scope.left - scope.calLeft
        ? 'toward the device'
        : 'away from the device';

  return (
    <Card>
      <CardHeader>
        <CardTitle>Live view</CardTitle>
        <CardDescription>
          Drawn on this device; the dashboard gets the same trace from the numbers sent.{' '}
          {sonar
            ? 'Bars are the echo of the inaudible tone. Movement spreads energy to the sides: right (red) is moving toward the device, left (blue) is moving away. Grey is the still width from calibration; the dashed line is the 10% edge.'
            : 'Sonar isn\u2019t running on this device, so the trace shows sound level instead of velocity. Only sonar motion alerts, so this device won\u2019t.'}
        </CardDescription>
      </CardHeader>
      <CardContent className='flex flex-col gap-3'>
        {sonar && (
          <>
            <canvas
              ref={spectrumRef}
              className='h-48 w-full'
              role='img'
              aria-label='Sonar spectrum around the tone'
            />
            <Text variant='label' size='sm'>
              {direction === 'still'
                ? 'Still'
                : `Moving ${direction}, about ${speed.toFixed(2)} m/s (${Math.round(shift)} Hz shift)`}
            </Text>
          </>
        )}
        <VelocityTrace
          kind={sonar ? 'velocity' : 'level'}
          now={frame.t}
          points={history.map((f) => ({
            t: f.t,
            v: sonar ? f.velocity : f.rms,
            moving: f.motion > 0,
          }))}
          markers={alertTimes.map((t) => ({ t, label: 'ALERT' }))}
        />
      </CardContent>
    </Card>
  );
}
