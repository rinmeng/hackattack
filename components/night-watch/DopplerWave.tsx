'use client';

import { useEffect, useRef, useState } from 'react';

import { Pause, Play } from 'lucide-react';

import { SENSOR_DEVICES, type SensorDeviceKind } from '@/components/DeviceSonarIcon';
import { Text } from '@/components/Text';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';

const TONE_HZ = 19_000;
const SOUND_SPEED = 343;
const PEAK_SPEED = 1.2;
const LAMBDA = 36;
const STILL_HZ = 12;
const DEVICE_CYCLE_MS = 4000;
const DEVICE_FADE_MS = 480;
const DEVICE_SLOT_W = 54;

/** Signed Doppler shift in Hz. Positive speed is toward the device and raises the echo. */
export function dopplerShiftHz(
  speedMps: number,
  toneHz: number,
  soundSpeed: number
): number {
  return (2 * speedMps * toneHz) / soundSpeed;
}

if (
  dopplerShiftHz(1, TONE_HZ, SOUND_SPEED) <= 0 ||
  dopplerShiftHz(-1, TONE_HZ, SOUND_SPEED) >= 0
) {
  throw new Error('doppler shift sign');
}

const MAX_SHIFT = dopplerShiftHz(PEAK_SPEED, TONE_HZ, SOUND_SPEED);

function cssVar(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

function smoothstep(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function envelope(x: number, a: number, b: number, fade = 22): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (x < lo || x > hi) return 0;
  return smoothstep((x - lo) / fade) * smoothstep((hi - x) / fade);
}

type Heading = 'Still' | 'Toward' | 'Away';

function headingOf(shift: number): Heading {
  if (Math.abs(shift) < STILL_HZ) return 'Still';
  return shift > 0 ? 'Toward' : 'Away';
}

function drawSonarArcs(
  ctx: CanvasRenderingContext2D,
  emitterX: number,
  cy: number,
  trace: string,
  alpha: number
) {
  ctx.save();
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.strokeStyle = trace;
    ctx.globalAlpha = alpha * (0.2 - i * 0.05);
    ctx.lineWidth = 1.25;
    ctx.arc(emitterX, cy, 12 + i * 9, Math.PI * 0.55, Math.PI * 1.45, true);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPhoneBody(
  ctx: CanvasRenderingContext2D,
  left: number,
  cy: number,
  ink: string,
  trace: string,
  card: string,
  alpha: number
) {
  const w = 26;
  const h = 50;
  const x = left;
  const y = cy - h / 2;
  const cx = x + w / 2;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 7);
  ctx.fillStyle = card;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.globalAlpha = alpha * 0.1;
  ctx.beginPath();
  ctx.roundRect(x + 3.5, y + 9, w - 7, h - 18, 3.5);
  ctx.fillStyle = ink;
  ctx.fill();

  ctx.globalAlpha = alpha * 0.55;
  ctx.beginPath();
  ctx.roundRect(cx - 4.5, y + 3.2, 9, 2.4, 1.2);
  ctx.fillStyle = ink;
  ctx.fill();

  ctx.globalAlpha = alpha * 0.4;
  ctx.beginPath();
  ctx.roundRect(cx - 4, y + h - 5.4, 8, 1.8, 1);
  ctx.fillStyle = ink;
  ctx.fill();

  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x + 1.5, cy, 2.1, 0, Math.PI * 2);
  ctx.fillStyle = trace;
  ctx.fill();
  ctx.restore();
}

function drawLaptopBody(
  ctx: CanvasRenderingContext2D,
  left: number,
  cy: number,
  ink: string,
  trace: string,
  card: string,
  alpha: number
) {
  const sw = 50;
  const sh = 30;
  const x = left;
  const y = cy - sh / 2;
  const cx = x + sw / 2;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.roundRect(x, y, sw, sh, 4);
  ctx.fillStyle = card;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.globalAlpha = alpha * 0.1;
  ctx.beginPath();
  ctx.roundRect(x + 3.5, y + 5.5, sw - 7, sh - 9, 2.4);
  ctx.fillStyle = ink;
  ctx.fill();

  ctx.globalAlpha = alpha * 0.55;
  ctx.beginPath();
  ctx.arc(cx, y + 3, 1.15, 0, Math.PI * 2);
  ctx.fillStyle = ink;
  ctx.fill();

  // Hinge and tapered base.
  const baseTop = y + sh;
  const baseH = 7.5;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(x + 2, baseTop);
  ctx.lineTo(x + sw - 2, baseTop);
  ctx.lineTo(x + sw + 4, baseTop + baseH);
  ctx.quadraticCurveTo(cx, baseTop + baseH + 1.6, x - 4, baseTop + baseH);
  ctx.closePath();
  ctx.fillStyle = card;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.globalAlpha = alpha * 0.35;
  ctx.beginPath();
  ctx.moveTo(x + 6, baseTop + 3.4);
  ctx.lineTo(x + sw - 6, baseTop + 3.4);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x + 1.5, cy, 2.1, 0, Math.PI * 2);
  ctx.fillStyle = trace;
  ctx.fill();
  ctx.restore();
}

function drawTabletBody(
  ctx: CanvasRenderingContext2D,
  left: number,
  cy: number,
  ink: string,
  trace: string,
  card: string,
  alpha: number
) {
  const w = 44;
  const h = 32;
  const x = left;
  const y = cy - h / 2;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5.5);
  ctx.fillStyle = card;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.globalAlpha = alpha * 0.1;
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, w - 8, h - 8, 3);
  ctx.fillStyle = ink;
  ctx.fill();

  ctx.globalAlpha = alpha * 0.55;
  ctx.beginPath();
  ctx.arc(x + 8, y + 3.2, 1.15, 0, Math.PI * 2);
  ctx.fillStyle = ink;
  ctx.fill();

  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x + 1.5, cy, 2.1, 0, Math.PI * 2);
  ctx.fillStyle = trace;
  ctx.fill();
  ctx.restore();
}

function deviceFootprint(kind: SensorDeviceKind): { width: number; height: number } {
  switch (kind) {
    case 'Laptop':
      return { width: 54, height: 46 };
    case 'Tablet':
      return { width: 44, height: 32 };
    default:
      return { width: 26, height: 50 };
  }
}

function drawDevice(
  ctx: CanvasRenderingContext2D,
  kind: SensorDeviceKind,
  left: number,
  cy: number,
  ink: string,
  trace: string,
  card: string,
  muted: string,
  alpha: number,
  scale: number
) {
  if (alpha <= 0.01) return;
  const ox = left + 2;
  ctx.save();
  ctx.translate(ox, cy);
  ctx.scale(scale, scale);
  ctx.translate(-ox, -cy);
  drawSonarArcs(ctx, left + 3, cy, trace, alpha);
  if (kind === 'Laptop') {
    drawLaptopBody(ctx, left, cy, ink, trace, card, alpha);
  } else if (kind === 'Tablet') {
    drawTabletBody(ctx, left, cy, ink, trace, card, alpha);
  } else {
    drawPhoneBody(ctx, left, cy, ink, trace, card, alpha);
  }
  const { width, height } = deviceFootprint(kind);
  ctx.globalAlpha = alpha * 0.85;
  ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = muted;
  ctx.fillText(kind, left + width / 2, cy + height / 2 + 6);
  ctx.restore();
}

function drawTarget(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  direction: Heading
) {
  ctx.save();
  for (const [radius, alpha] of [
    [18, 0.1],
    [11, 0.2],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(x, y, 6.5, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - 1.6, y - 1.6, 2.1, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.globalAlpha = 0.35;
  ctx.fill();
  ctx.globalAlpha = 1;

  if (direction !== 'Still') {
    const dir = direction === 'Toward' ? 1 : -1;
    ctx.translate(x + dir * 16, y);
    ctx.beginPath();
    ctx.moveTo(-3.2 * dir, -4.2);
    ctx.lineTo(3.4 * dir, 0);
    ctx.lineTo(-3.2 * dir, 4.2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  ctx.restore();
}

function strokeWave(
  ctx: CanvasRenderingContext2D,
  xFrom: number,
  xTo: number,
  mid: number,
  amp: number,
  color: string,
  width: number,
  phaseAt: (x: number) => number,
  glow: boolean
) {
  const lo = Math.min(xFrom, xTo);
  const hi = Math.max(xFrom, xTo);
  if (hi - lo < 2) return;
  const steps = Math.max(8, Math.ceil(hi - lo));

  const plot = (alpha: number, lineWidth: number) => {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    let started = false;
    for (let i = 0; i <= steps; i++) {
      const x = lo + ((hi - lo) * i) / steps;
      const env = envelope(x, xFrom, xTo);
      if (env <= 0.002) continue;
      const y = mid + amp * env * Math.sin(phaseAt(x));
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    if (started) ctx.stroke();
    ctx.globalAlpha = 1;
  };

  if (glow) plot(0.2, width * 3.4);
  plot(1, width);
}

function deviceMix(elapsedMs: number): {
  from: SensorDeviceKind;
  to: SensorDeviceKind;
  fromAlpha: number;
  toAlpha: number;
  fromScale: number;
  toScale: number;
} {
  const count = SENSOR_DEVICES.length;
  const idx = Math.floor(elapsedMs / DEVICE_CYCLE_MS) % count;
  const local = elapsedMs % DEVICE_CYCLE_MS;
  const from = SENSOR_DEVICES[idx];
  const to = SENSOR_DEVICES[(idx + 1) % count];
  if (local <= DEVICE_CYCLE_MS - DEVICE_FADE_MS) {
    return {
      from,
      to,
      fromAlpha: 1,
      toAlpha: 0,
      fromScale: 1,
      toScale: 0.88,
    };
  }
  const t = smoothstep((local - (DEVICE_CYCLE_MS - DEVICE_FADE_MS)) / DEVICE_FADE_MS);
  return {
    from,
    to,
    fromAlpha: 1 - t,
    toAlpha: t,
    fromScale: 1 - 0.12 * t,
    toScale: 0.88 + 0.12 * t,
  };
}

function hitDeviceSlot(x: number, y: number, w: number, h: number): boolean {
  const pad = 22;
  const slotLeft = w - pad - DEVICE_SLOT_W;
  const mid = h * 0.5;
  return x >= slotLeft - 10 && x <= w - 8 && y >= mid - 48 && y <= mid + 58;
}

/**
 * Emitted wave plus the echo. The echo tightens while the source approaches
 * and stretches while it recedes. The rAF loop stops when paused, hidden, or unmounted.
 * The emitter cycles Phone → Laptop → Tablet unless paused or reduced-motion is on.
 */
export function DopplerWave() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(false);
  const reduceRef = useRef(false);
  const kickRef = useRef(() => {});
  const deviceElapsedRef = useRef(0);
  const [paused, setPaused] = useState(false);
  const [readout, setReadout] = useState<{ shift: number; heading: Heading }>({
    shift: 0,
    heading: 'Still',
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reduceRef.current = mq.matches;
    if (mq.matches) {
      pausedRef.current = true;
      // oxlint-disable-next-line react/set-state-in-effect -- reduced motion is only known after mount; reading it during render would mismatch the server HTML
      setPaused(true);
    }
    const onMq = () => {
      reduceRef.current = mq.matches;
    };
    mq.addEventListener('change', onMq);

    let alive = true;
    let raf = 0;
    let last = 0;
    let elapsed = 0;
    let lastReadout = 0;
    let lastShift = 0;
    let lastHeading: Heading = 'Still';

    const draw = (ms: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w < 2 || h < 2) return;
      const pw = Math.floor(w * dpr);
      const ph = Math.floor(h * dpr);
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const ink = getComputedStyle(canvas).color;
      const toward = cssVar('--scope-toward', '#db2777');
      const away = cssVar('--scope-away', '#2563eb');
      const trace = cssVar('--scope-trace', '#8b5cf6');
      const muted = cssVar('--muted-foreground', ink);
      const border = cssVar('--border', muted);
      const card = cssVar('--card', '#fff');

      const pad = 22;
      const slotLeft = w - pad - DEVICE_SLOT_W;
      const mid = h * 0.5;
      const pathLeft = pad + 6;
      const pathRight = slotLeft - 12;
      const pathW = Math.max(80, pathRight - pathLeft);

      // Travel a wide span so the left side is never a large empty field, and
      // keep a generous gap to the device so the waves always have room.
      const travelMin = pathLeft + pathW * 0.05;
      const travelMax = pathLeft + pathW * 0.7;
      const travelMid = (travelMin + travelMax) / 2;
      const travelAmp = (travelMax - travelMin) / 2;

      const period = 6;
      const omega = (2 * Math.PI) / (period * 1000);
      const phase = omega * ms;
      const targetX = travelMid + travelAmp * Math.sin(phase);
      const speedMps = Math.cos(phase) * PEAK_SPEED;
      const shift = dopplerShiftHz(speedMps, TONE_HZ, SOUND_SPEED);
      const heading = headingOf(shift);
      const echoColor =
        heading === 'Still' ? trace : heading === 'Toward' ? toward : away;
      // Real walking-speed shifts are tiny; boost them so compression is visible.
      const visual = 1 + 0.78 * Math.tanh(shift / 90);
      const k0 = (2 * Math.PI) / LAMBDA;
      const kEcho = k0 * visual;
      const travelPhase = ms / 150;

      // Baseline path and faint ticks, so unused width still reads as a room.
      ctx.save();
      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      ctx.setLineDash([3.5, 4.5]);
      ctx.beginPath();
      ctx.moveTo(pathLeft, mid);
      ctx.lineTo(pathRight, mid);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.55;
      for (let t = 0; t <= 4; t++) {
        const tx = pathLeft + (pathW * t) / 4;
        ctx.beginPath();
        ctx.moveTo(tx, mid - 5);
        ctx.lineTo(tx, mid + 5);
        ctx.stroke();
      }
      ctx.restore();

      // Tone: constant wavelength, traveling from the device toward the target.
      strokeWave(
        ctx,
        slotLeft,
        targetX,
        mid,
        13,
        muted,
        1.55,
        (x) => k0 * (slotLeft - x) - travelPhase,
        false
      );
      // Echo: compressed (toward) or stretched (away), traveling back to the device.
      strokeWave(
        ctx,
        targetX,
        slotLeft,
        mid,
        17,
        echoColor,
        2.15,
        (x) => kEcho * (x - targetX) - travelPhase,
        true
      );

      drawTarget(ctx, targetX, mid, echoColor, heading);

      const mix = deviceMix(deviceElapsedRef.current);
      drawDevice(
        ctx,
        mix.from,
        slotLeft,
        mid,
        ink,
        trace,
        card,
        muted,
        mix.fromAlpha,
        mix.fromScale
      );
      drawDevice(
        ctx,
        mix.to,
        slotLeft,
        mid,
        ink,
        trace,
        card,
        muted,
        mix.toAlpha,
        mix.toScale
      );

      ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'center';
      ctx.fillStyle = echoColor;
      ctx.globalAlpha = 0.9;
      const echoLabelX = Math.min(Math.max(targetX, pathLeft + 18), slotLeft - 36);
      ctx.fillText('echo', echoLabelX, mid + 32);
      ctx.globalAlpha = 1;

      const now = performance.now();
      if (now - lastReadout > 80) {
        lastReadout = now;
        const rounded = Math.round(shift);
        if (rounded !== lastShift || heading !== lastHeading) {
          lastShift = rounded;
          lastHeading = heading;
          setReadout({ shift: rounded, heading });
        }
      }
    };

    const loop = (now: number) => {
      if (!alive || pausedRef.current || document.hidden) return;
      const rate = reduceRef.current ? 0.2 : 1;
      const dt = last ? Math.min(40, now - last) : 0;
      last = now;
      elapsed += dt * rate;
      // Device cycling freezes under reduced motion, even if the wave is playing slowly.
      if (!reduceRef.current) deviceElapsedRef.current += dt;
      draw(elapsed);
      raf = requestAnimationFrame(loop);
    };

    const kick = () => {
      cancelAnimationFrame(raf);
      last = 0;
      draw(elapsed);
      if (!alive || pausedRef.current || document.hidden) return;
      raf = requestAnimationFrame(loop);
    };
    kickRef.current = kick;
    document.addEventListener('visibilitychange', kick);
    const ro = new ResizeObserver(kick);
    ro.observe(canvas);
    const mo = new MutationObserver(kick);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'style'],
    });
    kick();

    return () => {
      alive = false;
      kickRef.current = () => {};
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', kick);
      mq.removeEventListener('change', onMq);
      ro.disconnect();
      mo.disconnect();
    };
  }, []);

  const bar = Math.min(1, Math.abs(readout.shift) / Math.max(1, MAX_SHIFT));
  const toward = readout.shift >= 0;

  return (
    <figure className='flex flex-col gap-3'>
      <div className='overflow-hidden rounded-2xl border bg-card'>
        <canvas
          ref={canvasRef}
          className='block h-56 w-full text-foreground'
          role='img'
          aria-label='Emitted wave and reflected wave from a phone, laptop, or tablet. The echo tightens as the source moves toward the device and stretches as it moves away. Click the device to switch.'
          onClick={(event) => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            const rect = canvas.getBoundingClientRect();
            const x = event.clientX - rect.left;
            const y = event.clientY - rect.top;
            if (!hitDeviceSlot(x, y, rect.width, rect.height)) return;
            const idx =
              Math.floor(deviceElapsedRef.current / DEVICE_CYCLE_MS) %
              SENSOR_DEVICES.length;
            deviceElapsedRef.current = (idx + 1) * DEVICE_CYCLE_MS;
            kickRef.current();
          }}
          onMouseMove={(event) => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            const rect = canvas.getBoundingClientRect();
            const x = event.clientX - rect.left;
            const y = event.clientY - rect.top;
            canvas.style.cursor = hitDeviceSlot(x, y, rect.width, rect.height)
              ? 'pointer'
              : 'default';
          }}
          onMouseLeave={(event) => {
            (event.currentTarget as HTMLCanvasElement).style.cursor = 'default';
          }}
        />
        <div className='flex flex-col gap-2 border-t px-4 py-3'>
          <div className='relative h-2 w-full rounded-full bg-muted'>
            <span
              aria-hidden
              className='absolute top-[-3px] bottom-[-3px] left-1/2 w-px -translate-x-px
                bg-foreground/50'
            />
            <span
              className={cn(
                'absolute top-0 h-2 rounded-full',
                toward ? 'left-1/2' : 'right-1/2'
              )}
              style={{
                width: `${bar * 50}%`,
                background: toward ? 'var(--scope-toward)' : 'var(--scope-away)',
              }}
            />
          </div>
          <div
            className='flex items-center justify-between text-[10px]
              text-muted-foreground'
          >
            <span>Away</span>
            <span>0 Hz</span>
            <span>Toward</span>
          </div>
          <div className='flex items-center justify-center gap-2'>
            <span
              className={cn(
                'rounded-full border px-2 py-0.5 text-xs font-medium',
                readout.heading === 'Toward' &&
                  `border-[color-mix(in_oklab,var(--scope-toward)_45%,var(--border))]
                  text-[var(--scope-toward)]`,
                readout.heading === 'Away' &&
                  `border-[color-mix(in_oklab,var(--scope-away)_45%,var(--border))]
                  text-[var(--scope-away)]`,
                readout.heading === 'Still' && 'text-muted-foreground'
              )}
            >
              {readout.heading}
            </span>
            <span className='font-mono text-sm tabular-nums'>
              Δf {readout.shift > 0 ? '+' : ''}
              {readout.shift} Hz
            </span>
          </div>
        </div>
      </div>
      <div className='flex items-center justify-between gap-3'>
        <Text variant='muted' size='sm'>
          The grey wave is the tone. The coloured wave is the echo.
        </Text>
        <Button
          type='button'
          variant='outline'
          size='sm'
          aria-pressed={!paused}
          onClick={() => {
            pausedRef.current = !pausedRef.current;
            setPaused(pausedRef.current);
            kickRef.current();
          }}
        >
          {paused ? <Play /> : <Pause />}
          {paused ? 'Play' : 'Pause'}
        </Button>
      </div>
    </figure>
  );
}
