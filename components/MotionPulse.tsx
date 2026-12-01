import { cn } from '@/lib/utils';

/** Motion-detected status, matching the existing hero alert ping. */
export function MotionPulse({
  active,
  label,
  detail,
  className,
}: {
  active: boolean;
  label?: string;
  detail?: string;
  className?: string;
}) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-sm', className)}>
      <span className='motion-dot relative flex size-2.5'>
        {active ? (
          <span
            className='absolute inline-flex size-full animate-ping rounded-full
              bg-destructive opacity-75 motion-reduce:animate-none'
          />
        ) : null}
        <span
          className={cn(
            'relative inline-flex size-2.5 rounded-full',
            active ? 'bg-destructive' : 'bg-muted-foreground/40'
          )}
        />
      </span>
      <span className='flex flex-col leading-tight'>
        <span>{label ?? (active ? 'Motion detected' : 'All quiet')}</span>
        {detail ? <span className='text-xs text-muted-foreground'>{detail}</span> : null}
      </span>
    </span>
  );
}
