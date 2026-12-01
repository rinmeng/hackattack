import { Text } from '@/components/Text';
import { cn } from '@/lib/utils';

interface StatTileProps {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  className?: string;
}

/** A small label/value tile for status readouts. */
export function StatTile({ label, value, hint, className }: StatTileProps) {
  return (
    <div className={cn('flex flex-col gap-1 rounded-2xl border p-3', className)}>
      <Text variant='muted' size='xs'>
        {label}
      </Text>
      <Text variant='label' size='md' className='tabular-nums'>
        {value}
      </Text>
      {hint && (
        <Text variant='caption' size='xs'>
          {hint}
        </Text>
      )}
    </div>
  );
}
