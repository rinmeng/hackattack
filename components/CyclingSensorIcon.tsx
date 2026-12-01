'use client';

import { useEffect, useState } from 'react';

import { DeviceSonarIcon, SENSOR_DEVICES } from '@/components/DeviceSonarIcon';
import { cn } from '@/lib/utils';

const HOLD_MS = 4000;

/** Auto-cycles Phone → Laptop → Tablet with a crossfade. Stops when reduced motion is on. */
export function CyclingSensorIcon({
  className,
  iconClassName,
}: {
  className?: string;
  iconClassName?: string;
}) {
  const [index, setIndex] = useState(0);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    // oxlint-disable-next-line react/set-state-in-effect -- reduced motion is only known after mount
    setReduce(mq.matches);
    const onChange = () => setReduce(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % SENSOR_DEVICES.length);
    }, HOLD_MS);
    return () => window.clearInterval(id);
  }, [reduce]);

  const label = SENSOR_DEVICES[index];

  return (
    <div className={cn('flex flex-col items-center gap-2', className)}>
      <div
        className='relative flex size-20 items-center justify-center rounded-2xl border
          bg-card shadow-lg'
      >
        {SENSOR_DEVICES.map((kind, i) => (
          <DeviceSonarIcon
            key={kind}
            kind={kind}
            className={cn(
              `absolute size-9 text-foreground transition-[opacity,transform] duration-500
              ease-out motion-reduce:transition-none`,
              i === index ? 'scale-100 opacity-100' : 'scale-90 opacity-0',
              iconClassName
            )}
          />
        ))}
      </div>
      <span
        className='rounded-full border bg-card/95 px-2.5 py-0.5 text-[10px] font-medium
          text-muted-foreground shadow-sm backdrop-blur'
      >
        {label}
      </span>
    </div>
  );
}
