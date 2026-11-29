import { MoonStar, Smartphone } from 'lucide-react';

import { Text } from '@/components/Text';

const RINGS = [0, 1, 2, 3];

/**
 * Decorative hero visual: a phone sending out sonar rings, with a sample
 * "Was this you?" alert. Nothing here is live or clickable.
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

      {/* The sensor */}
      <div className='absolute inset-0 m-auto flex size-20 items-center justify-center'>
        <div
          className='flex size-20 items-center justify-center rounded-2xl border bg-card
            shadow-lg'
        >
          <Smartphone className='size-9 text-foreground' />
        </div>
      </div>

      {/* Sample alert */}
      <div
        className='fade-in-from-right absolute right-0 bottom-0 w-52 rounded-xl border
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
          <div className='rounded-md bg-primary py-1.5 text-primary-foreground'>
            Yes, me
          </div>
          <div className='rounded-md border py-1.5'>Not me</div>
        </div>
      </div>

      {/* Night badge */}
      <div
        className='fade-in-from-left absolute top-6 left-0 flex items-center gap-2
          rounded-full border bg-card/95 px-3 py-1.5 shadow-md backdrop-blur delay-[600ms]
          lg:-left-4'
      >
        <MoonStar className='size-3.5' />
        <Text size='xs' className='font-mono'>
          19.0 kHz · listening
        </Text>
      </div>
    </div>
  );
}
