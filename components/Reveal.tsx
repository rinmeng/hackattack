'use client';

import { useEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils';
import { getDelayClass } from '@/utils/animations';

interface RevealProps {
  children: React.ReactNode;
  /** Position in a group; each step waits a little longer, so items appear one by one. */
  index?: number;
  /** Direction the item slides in from. */
  from?: 'bottom' | 'left' | 'right';
  className?: string;
}

const HIDDEN = {
  bottom: 'translate-y-10',
  left: '-translate-x-10',
  right: 'translate-x-10',
} as const;

/**
 * Fades and slides its children in the first time they scroll into view.
 * People who prefer reduced motion see the content straight away.
 */
export function Reveal({ children, index = 0, from = 'bottom', className }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={cn(
        'transition-[opacity,translate] duration-700 ease-out',
        `motion-reduce:translate-0 motion-reduce:opacity-100
        motion-reduce:transition-none`,
        getDelayClass(index * 2),
        shown ? 'translate-0 opacity-100' : cn('opacity-0', HIDDEN[from]),
        className
      )}
    >
      {children}
    </div>
  );
}
