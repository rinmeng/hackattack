'use client';

import { useEffect, useState } from 'react';

import { cn } from '@/lib/utils';

interface SlideDotsProps {
  slides: readonly { id: string; label: string }[];
}

/** Side navigation for a `SlideDeck`: one dot per slide, the current one highlighted. */
export function SlideDots({ slides }: SlideDotsProps) {
  const [active, setActive] = useState(slides[0]?.id);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
        }
      },
      // A slide is current once it covers the middle of the screen.
      { rootMargin: '-50% 0px -50% 0px' }
    );
    for (const { id } of slides) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [slides]);

  return (
    <nav
      aria-label='Slides'
      className='fixed top-1/2 right-4 z-40 hidden -translate-y-1/2 flex-col gap-3 md:flex
        lg:right-6'
    >
      {slides.map(({ id, label }) => {
        const current = id === active;
        return (
          <a
            key={id}
            href={`#${id}`}
            aria-label={label}
            aria-current={current ? 'true' : undefined}
            onClick={(e) => {
              e.preventDefault();
              document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
            }}
            className='group flex items-center justify-end gap-2 py-1 active:scale-[0.98]
              motion-reduce:active:scale-100'
          >
            <span
              className='pointer-events-none text-xs text-muted-foreground opacity-0
                transition-opacity group-hover:opacity-100
                group-focus-visible:opacity-100'
            >
              {label}
            </span>
            <span
              className={cn(
                'block transition-all',
                current
                  ? 'h-6 w-2 rounded-full bg-foreground'
                  : `size-2 rounded-full bg-muted-foreground/40
                    group-hover:bg-muted-foreground`
              )}
            />
          </a>
        );
      })}
    </nav>
  );
}
