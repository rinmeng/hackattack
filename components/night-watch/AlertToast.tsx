import { CircleCheckIcon, TriangleAlertIcon } from 'lucide-react';

import { Text } from '@/components/Text';
import { Button } from '@/components/ui';

interface AlertToastProps {
  title: string;
  /** Seconds left before "Yes, me" answers itself, or null when answered. */
  secondsLeft: number | null;
  onYes: () => void;
  onNo: () => void;
}

/**
 * Body of the "Was this you?" toast (rendered with toast.custom): icon and title
 * on one row, the answer buttons below. Once answered it becomes a check row.
 */
export function AlertToast({ title, secondsLeft, onYes, onNo }: AlertToastProps) {
  const answered = secondsLeft === null;
  return (
    <div
      className='flex w-(--width) flex-col gap-3 rounded-(--radius) border bg-popover p-4
        text-popover-foreground shadow-lg'
    >
      {/* Keyed so the row fades in fresh when it switches to the check. */}
      <div
        key={answered ? 'done' : 'ask'}
        className='flex items-center gap-2 animate-in fade-in duration-300'
      >
        {answered ? (
          <CircleCheckIcon className='size-4 shrink-0 text-primary' />
        ) : (
          <TriangleAlertIcon className='size-4 shrink-0 text-destructive' />
        )}
        <Text variant='label' size='sm'>
          {answered ? 'Yes, me' : title}
        </Text>
      </div>
      {!answered && (
        <div className='flex justify-end gap-2'>
          <Button size='sm' variant='outline' onClick={onNo}>
            Not me
          </Button>
          <Button size='sm' className='tabular-nums' onClick={onYes}>
            Yes, me ({secondsLeft}s)
          </Button>
        </div>
      )}
    </div>
  );
}
