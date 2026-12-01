'use client';

import { useState } from 'react';

import { Reveal } from '@/components/Reveal';
import { Text } from '@/components/Text';
import { cn } from '@/lib/utils';

export interface WorkedExample {
  label: string;
  mps: number;
  hz: number;
  caption: string;
}

/** Interactive Doppler worked-example cards with a selected-state caption. */
export function WorkedExamples({ items }: { items: readonly WorkedExample[] }) {
  const [active, setActive] = useState<string | null>(null);
  const current = items.find((item) => item.label === active);

  return (
    <div className='flex flex-col gap-3'>
      <div className='grid gap-4 sm:grid-cols-3'>
        {items.map((ex, idx) => {
          const selected = active === ex.label;
          return (
            <Reveal key={ex.label} index={idx + 2} className='h-full'>
              <button
                type='button'
                onClick={() => setActive(selected ? null : ex.label)}
                aria-pressed={selected}
                className={cn(
                  `hover-lift flex h-full w-full flex-col gap-1 rounded-2xl border bg-card
                  p-5 text-left shadow-sm outline-none
                  transition-[border-color,box-shadow,transform] duration-200
                  focus-visible:ring-2 focus-visible:ring-ring/50 active:scale-[0.98]
                  motion-reduce:transition-none motion-reduce:active:scale-100`,
                  selected &&
                    `border-[var(--scope-trace)] ring-1
                    ring-[color-mix(in_oklab,var(--scope-trace)_35%,transparent)]`
                )}
              >
                <Text variant='muted' size='sm'>
                  {ex.label} · {ex.mps} m/s
                </Text>
                <Text
                  variant='hd-xl'
                  as='p'
                  className='font-mono font-semibold tracking-tight'
                >
                  ≈{ex.hz} Hz
                </Text>
                <Text variant='muted' size='xs'>
                  {ex.caption}
                </Text>
              </button>
            </Reveal>
          );
        })}
      </div>
      <p
        className={cn(
          'text-center text-sm text-muted-foreground transition-opacity duration-200',
          current ? 'opacity-100' : 'opacity-0'
        )}
        aria-live='polite'
      >
        {current
          ? `A ${current.label.toLowerCase()} at ${current.mps} m/s shifts the echo by about ${current.hz} Hz.`
          : 'Select a card to see that shift in plain language.'}
      </p>
    </div>
  );
}
