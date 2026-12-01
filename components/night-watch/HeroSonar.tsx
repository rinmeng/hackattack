import { Radar } from 'lucide-react';

import { CyclingSensorIcon } from '@/components/CyclingSensorIcon';
import { FrequencyBars } from '@/components/FrequencyBars';
import { Text } from '@/components/Text';

const RINGS = [0, 1, 2, 3];

/**
 * Decorative hero visual: a phone, laptop, or tablet sending out sonar rings,
 * with a sample "Was this you?" alert. The Radar badge is the product mark and
 * stays put. Nothing here is live.
 */
export function HeroSonar() {
  return (
    <div
      aria-hidden
      className='relative mx-auto aspect-square w-full max-w-md select-none'
    >
      {/* Static guide circles */}
      {[0.35, 0.6, 0.85].map((s) => (
        <div
          key={s}
          className='absolute inset-0 m-auto rounded-full border border-dashed
            border-border'
          style={{ width: `${s * 100}%`, height: `${s * 100}%` }}
        />
      ))}

      {/* Expanding sonar pulses */}
      {RINGS.map((i) => (
        <div
          key={i}
          className='sonar-ring absolute inset-0 rounded-full border-2
            border-foreground/40'
          style={{ animationDelay: `${i * 0.9}s` }}
        />
      ))}

      {/* The sensor: cycles Phone → Laptop → Tablet */}
      <div
        className='float-soft absolute inset-0 m-auto flex flex-col items-center
          justify-center'
      >
        <CyclingSensorIcon />
      </div>

      {/* Sample alert */}
      <div
        className='fade-in-from-right absolute right-0 bottom-0 w-52 rounded-2xl border
          bg-card/95 p-4 shadow-xl backdrop-blur delay-[800ms] sm:bottom-4 sm:w-60
          lg:-right-6'
      >
        <div className='mb-2 flex items-center gap-2'>
          <span className='relative flex size-2.5'>
            <span
              className='absolute inline-flex size-full animate-ping rounded-full
                bg-destructive opacity-75 motion-reduce:animate-none'
            />
            <span className='relative inline-flex size-2.5 rounded-full bg-destructive' />
          </span>
          <Text variant='muted' size='xs'>
            Living room · You’re away
          </Text>
        </div>
        <Text variant='label' size='sm' as='p'>
          Was this you?
        </Text>
        <Text variant='muted' size='xs' as='p' className='mb-3'>
          Movement toward the sensor, about 0.8 m/s
        </Text>
        <div className='grid grid-cols-2 gap-2 text-center text-xs font-medium'>
          <div className='rounded-full bg-primary py-1.5 text-primary-foreground'>
            Yes, me
          </div>
          <div className='rounded-full border py-1.5'>Not me</div>
        </div>
      </div>

      {/* Night badge */}
      <div
        className='fade-in-from-left absolute top-6 left-0 flex items-center gap-2
          rounded-full border bg-card/95 px-3 py-1.5 shadow-md backdrop-blur delay-[600ms]
          lg:-left-4'
      >
        <Radar className='size-3.5' />
        <Text size='xs' className='font-mono'>
          19.0 kHz · listening
        </Text>
        <FrequencyBars active />
      </div>
    </div>
  );
}
