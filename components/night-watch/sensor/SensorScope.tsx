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
import { SCOPE_HISTORY_FRAMES } from '@/lib/night-watch/constants';
import { dopplerSpeed } from '@/lib/night-watch/sensor/sonar';
import type { NwFrame, NwMode, NwSonarScope } from '@/lib/types';

interface SensorScopeProps {
  scope: NwSonarScope | null;
  frame: NwFrame | null;
  mode: NwMode;
}

interface HistoryPoint {
  t: number;
  left: number;
  right: number;
  rms: number;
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

function drawHistory(canvas: HTMLCanvasElement, history: HistoryPoint[], sonar: boolean) {
  const p = prepare(canvas);
  if (!p) return;
  const { ctx, w, h } = p;
  const c = palette(canvas);
  if (history.length < 2) return;
  const x = (i: number) => (i / (SCOPE_HISTORY_FRAMES - 1)) * w;

  ctx.strokeStyle = c.border;
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();

  const offset = SCOPE_HISTORY_FRAMES - history.length;
  const line = (values: number[], color: string, y: (v: number) => number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    values.forEach((v, i) =>
      i === 0 ? ctx.moveTo(x(i + offset), y(v)) : ctx.lineTo(x(i + offset), y(v))
    );
    ctx.stroke();
    ctx.lineWidth = 1;
  };

  if (sonar) {
    // Toward (right shift) plotted up, away (left shift) plotted down.
    const max = Math.max(6, ...history.map((p) => Math.max(p.left, p.right)));
    line(
      history.map((p) => p.right),
      c.toward,
      (v) => h / 2 - (v / max) * (h / 2 - 4)
    );
    line(
      history.map((p) => p.left),
      c.away,
      (v) => h / 2 + (v / max) * (h / 2 - 4)
    );
  } else {
    const values = history.map((p) => p.rms);
    const lo = Math.min(...values) - 3;
    const hi = Math.max(...values) + 3;
    line(values, c.fg, (v) => h - 4 - ((v - lo) / (hi - lo)) * (h - 8));
  }
}

/** Live, local-only view: sonar tone spread (Doppler) and a rolling history. */
export function SensorScope({ scope, frame, mode }: SensorScopeProps) {
  const spectrumRef = useRef<HTMLCanvasElement | null>(null);
  const historyRef = useRef<HTMLCanvasElement | null>(null);
  const history = useRef<HistoryPoint[]>([]);

  useEffect(() => {
    if (!frame) return;
    const list = history.current;
    if (list.length > 0 && list[list.length - 1].t === frame.t) return;
    list.push({
      t: frame.t,
      left: scope ? Math.max(0, scope.left - scope.calLeft) : 0,
      right: scope ? Math.max(0, scope.right - scope.calRight) : 0,
      rms: frame.rms,
    });
    if (list.length > SCOPE_HISTORY_FRAMES)
      list.splice(0, list.length - SCOPE_HISTORY_FRAMES);
    if (scope && spectrumRef.current) drawSpectrum(spectrumRef.current, scope);
    if (historyRef.current)
      drawHistory(historyRef.current, list, mode === 'sonar' && scope !== null);
  }, [frame, scope, mode]);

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
          Drawn on this device only; none of this is sent.{' '}
          {sonar
            ? 'Bars are the echo of the inaudible tone. Movement spreads energy to the sides: right (red) is moving toward the device, left (blue) is moving away. Grey is the still width from calibration; the dashed line is the 10% edge.'
            : 'Overall level over the last 15 seconds.'}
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
        <canvas
          ref={historyRef}
          className='h-28 w-full'
          role='img'
          aria-label={sonar ? 'Doppler shift over time' : 'Sound level over time'}
        />
        <Text variant='caption' size='xs'>
          {sonar
            ? 'Last 15 s: red above the line = toward, blue below = away (bins beyond calibration).'
            : `Last 15 s of level (now ${frame.rms} dB). Sonar isn't available on this device, so there's no Doppler view.`}
        </Text>
      </CardContent>
    </Card>
  );
}
