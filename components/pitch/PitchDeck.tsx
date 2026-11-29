'use client';

import { useCallback, useEffect, useState } from 'react';

import { PITCH_SLIDES } from '@/components/pitch/slides';
import { Text } from '@/components/Text';
import { Kbd } from '@/components/ui';
import { cn } from '@/lib/utils';

const formatTime = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Where we are in the deck: a slide and how many of its reveals are showing. */
interface Position {
  slide: number;
  step: number;
}

/**
 * Full-screen pitch deck. It covers the site navbar and always renders in dark mode.
 *
 * Keys: → / Space / PageDown next, ← / PageUp back (clickers send PageUp/PageDown),
 * N presenter notes and timer, F fullscreen, T restart the timer, D open the dashboard.
 */
export function PitchDeck() {
  const [pos, setPos] = useState<Position>({ slide: 0, step: 0 });
  const [notes, setNotes] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  const slide = PITCH_SLIDES[pos.slide];

  const next = useCallback(() => {
    // The timer starts with the first click, so setting up doesn't count.
    setStartedAt((s) => s ?? Date.now());
    setPos(({ slide, step }) =>
      step < PITCH_SLIDES[slide].steps
        ? { slide, step: step + 1 }
        : slide < PITCH_SLIDES.length - 1
          ? { slide: slide + 1, step: 0 }
          : { slide, step }
    );
  }, []);

  const back = useCallback(() => {
    setPos(({ slide, step }) =>
      step > 0
        ? { slide, step: step - 1 }
        : slide > 0
          ? { slide: slide - 1, step: PITCH_SLIDES[slide - 1].steps }
          : { slide, step }
    );
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      switch (e.key) {
        case 'ArrowRight':
        case 'PageDown':
        case ' ':
          e.preventDefault();
          next();
          break;
        case 'ArrowLeft':
        case 'PageUp':
          e.preventDefault();
          back();
          break;
        case 'n':
        case 'N':
          setNotes((n) => !n);
          break;
        case 'f':
        case 'F':
          if (document.fullscreenElement) void document.exitFullscreen();
          else void document.documentElement.requestFullscreen();
          break;
        case 't':
        case 'T':
          setStartedAt(Date.now());
          break;
        case 'd':
        case 'D':
          window.open('/dashboard', '_blank');
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, back]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  const elapsed = startedAt === null ? 0 : Math.max(0, (now - startedAt) / 1000);
  const behind = startedAt !== null && elapsed > slide.end + 5;
  const progress = ((pos.slide + 1) / PITCH_SLIDES.length) * 100;

  return (
    <div
      className='dark fixed inset-0 z-[60] overflow-hidden bg-background text-foreground'
    >
      {/* Remounting on each slide replays its entrance animations. */}
      <section
        key={slide.id}
        aria-label={slide.title}
        className='relative isolate flex h-full w-full items-center justify-center px-16
          py-14 lg:px-24'
        onClick={next}
      >
        <div className='w-full max-w-7xl' onClick={(e) => e.stopPropagation()}>
          {slide.render(pos.step)}
        </div>
      </section>

      {/* Progress along the bottom edge. */}
      <div className='absolute inset-x-0 bottom-0 h-1 bg-muted'>
        <div
          className='h-full bg-foreground transition-[width] duration-500'
          style={{ width: `${progress}%` }}
        />
      </div>

      {notes && (
        <aside
          className='absolute top-6 right-6 flex w-[28rem] flex-col gap-4 border
            bg-card/95 p-6 shadow-2xl backdrop-blur'
        >
          <div className='flex items-baseline justify-between gap-4'>
            <Text as='span' className='font-mono text-3xl font-semibold'>
              <span className={cn(behind && 'text-destructive')}>
                {formatTime(elapsed)}
              </span>
              <span className='text-muted-foreground'> / 4:00</span>
            </Text>
            <Text as='span' variant='muted' size='sm' className='font-mono'>
              {pos.slide + 1}/{PITCH_SLIDES.length}
              {slide.steps > 0 && ` · step ${pos.step}/${slide.steps}`}
            </Text>
          </div>
          <div>
            <Text as='p' size='lg' className='font-semibold'>
              {slide.presenter}
            </Text>
            <Text as='p' variant='muted' size='sm' className='font-mono'>
              {slide.title} · {formatTime(slide.start)}–{formatTime(slide.end)}
            </Text>
          </div>
          <ul className='flex list-disc flex-col gap-2 pl-5'>
            {slide.notes.map((note) => (
              <li key={note}>
                <Text as='span' size='md'>
                  {note}
                </Text>
              </li>
            ))}
          </ul>
          {pos.slide + 1 < PITCH_SLIDES.length && (
            <Text as='p' variant='muted' size='sm'>
              Next: {PITCH_SLIDES[pos.slide + 1].title} (
              {PITCH_SLIDES[pos.slide + 1].presenter})
            </Text>
          )}
          <Text
            as='p'
            variant='muted'
            size='xs'
            className='flex flex-wrap items-center gap-1.5'
          >
            <Kbd>←</Kbd>
            <Kbd>→</Kbd> move · <Kbd>N</Kbd> notes · <Kbd>F</Kbd> fullscreen ·{' '}
            <Kbd>T</Kbd> restart timer · <Kbd>D</Kbd> dashboard
          </Text>
        </aside>
      )}
    </div>
  );
}
