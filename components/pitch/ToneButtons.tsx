'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { Volume2 } from 'lucide-react';

import { Text } from '@/components/Text';
import { Button, Kbd } from '@/components/ui';
import { cn } from '@/lib/utils';

const TONES = [
  { key: '1', hz: 12_000, label: '12 kHz', hint: 'almost everyone' },
  { key: '2', hz: 17_000, label: '17 kHz', hint: 'younger ears' },
  { key: '3', hz: 19_000, label: '19 kHz', hint: 'what the sensor uses' },
] as const;

/** How long each tone plays, in seconds. */
const TONE_SECONDS = 3;

/**
 * Plays pure sine tones for the "can you hear this?" moment in the pitch.
 * Keys 1–3 play a tone and S stops it, so the presenter doesn't need the mouse.
 */
export function ToneButtons() {
  const ctxRef = useRef<AudioContext | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);

  const stop = useCallback(() => {
    stopRef.current?.();
    stopRef.current = null;
    setPlaying(null);
  }, []);

  const play = useCallback(
    (hz: number) => {
      stop();
      ctxRef.current ??= new AudioContext();
      const ctx = ctxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = hz;
      // Short fades so the tone doesn't click on and off (a click is audible to everyone).
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.3, now + 0.08);
      gain.gain.setValueAtTime(0.3, now + TONE_SECONDS - 0.08);
      gain.gain.linearRampToValueAtTime(0, now + TONE_SECONDS);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + TONE_SECONDS);
      osc.onended = () => setPlaying((p) => (p === hz ? null : p));
      stopRef.current = () => {
        gain.gain.cancelScheduledValues(ctx.currentTime);
        gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.05);
        osc.stop(ctx.currentTime + 0.06);
      };
      setPlaying(hz);
    },
    [stop]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tone = TONES.find((t) => t.key === e.key);
      if (tone) play(tone.hz);
      if (e.key === 's' || e.key === 'S') stop();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stopRef.current?.();
    };
  }, [play, stop]);

  return (
    <div className='grid w-full max-w-4xl grid-cols-3 gap-4'>
      {TONES.map((tone) => (
        <Button
          key={tone.hz}
          variant={playing === tone.hz ? 'default' : 'outline'}
          className='h-auto flex-col gap-2 py-6'
          onClick={() => (playing === tone.hz ? stop() : play(tone.hz))}
        >
          <Volume2 className={cn('size-6', playing === tone.hz && 'animate-pulse')} />
          <span className='font-mono text-3xl font-semibold'>{tone.label}</span>
          <Text as='span' variant='muted' size='sm' className='flex items-center gap-2'>
            <Kbd>{tone.key}</Kbd> {tone.hint}
          </Text>
        </Button>
      ))}
    </div>
  );
}
