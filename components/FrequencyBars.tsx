'use client';

import { cn } from '@/lib/utils';

/** Decorative live frequency bars. Use next to a “Listening…” status, not as the real FFT. */
export function FrequencyBars({
  active = true,
  className,
}: {
  active?: boolean;
  className?: string;
}) {
  const delays = [0, 0.15, 0.05, 0.25, 0.1, 0.2, 0.08];
  return (
    <div
      className={cn('flex h-4 items-end gap-0.5', className)}
      aria-hidden
      data-active={active || undefined}
    >
      {delays.map((delay, i) => (
        <span
          key={i}
          className='freq-bar w-0.5 rounded-full'
          style={{
            height: `${8 + ((i * 5) % 10)}px`,
            animationDelay: `${delay}s`,
            animationPlayState: active ? 'running' : 'paused',
            opacity: 0.45 + (i % 3) * 0.2,
          }}
        />
      ))}
    </div>
  );
}
