import { FrequencyBars } from '@/components/FrequencyBars';
import { MotionPulse } from '@/components/MotionPulse';
import { Text } from '@/components/Text';
import { cn } from '@/lib/utils';

export type SensorStatusKind =
  'idle' | 'busy' | 'listening' | 'motion' | 'error' | 'offline';

/** Animated status pill used on the sensor page and live dashboard cards. */
export function SensorStatus({
  kind,
  label,
  detail,
  progress,
  className,
}: {
  kind: SensorStatusKind;
  label: string;
  detail?: string;
  /** 0–1 fill, shown under the pill (calibration / room scan). */
  progress?: number;
  className?: string;
}) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <span
        className={cn(
          `inline-flex w-fit max-w-full items-center gap-2 rounded-full border px-2.5
          py-1`,
          kind === 'motion' && 'border-destructive/40 bg-destructive/10 text-destructive',
          kind === 'listening' &&
            `border-[color-mix(in_oklab,var(--scope-trace)_45%,var(--border))]
            bg-[color-mix(in_oklab,var(--scope-trace)_12%,transparent)]`,
          kind === 'busy' &&
            'border-[color-mix(in_oklab,var(--scope-trace)_35%,var(--border))]',
          kind === 'error' && 'border-destructive/40 bg-destructive/10 text-destructive',
          kind === 'offline' && 'border-destructive/30 text-destructive',
          kind === 'idle' && 'bg-background text-muted-foreground'
        )}
      >
        {kind === 'motion' ? (
          <MotionPulse active label={label} detail={detail} />
        ) : (
          <>
            {kind === 'listening' ? <FrequencyBars active /> : null}
            {kind === 'busy' ? (
              <span
                className='size-1.5 shrink-0 rounded-full bg-[var(--scope-trace)]
                  motion-safe:animate-pulse'
              />
            ) : null}
            {kind === 'idle' ? (
              <span className='size-1.5 shrink-0 rounded-full bg-muted-foreground/40' />
            ) : null}
            {kind === 'error' || kind === 'offline' ? (
              <span className='size-1.5 shrink-0 rounded-full bg-destructive' />
            ) : null}
            <span className='flex min-w-0 flex-col leading-tight'>
              <Text as='span' size='xs' className='font-medium'>
                {label}
              </Text>
              {detail ? (
                <Text as='span' variant='muted' size='xs'>
                  {detail}
                </Text>
              ) : null}
            </span>
          </>
        )}
      </span>
      {typeof progress === 'number' ? (
        <span
          className='block h-1 overflow-hidden rounded-full bg-muted'
          role='progressbar'
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(Math.min(1, Math.max(0, progress)) * 100)}
        >
          <span
            className='block h-full rounded-full bg-[var(--scope-trace)]
              transition-[width] duration-300 motion-reduce:transition-none'
            style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
          />
        </span>
      ) : null}
    </div>
  );
}
