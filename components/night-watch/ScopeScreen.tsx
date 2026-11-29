import type { ReactNode } from 'react';

import { TopographyBackground } from '@/components/animate-ui/backgrounds/topography';
import { cn } from '@/lib/utils';

interface ScopeScreenProps {
  children: ReactNode;
  className?: string;
}

/**
 * Frame for live plots: a faint drifting topography behind the canvas, on the theme's
 * card colour. The canvas reads the `--scope-*` accents from `app/globals.css`.
 */
export function ScopeScreen({ children, className }: ScopeScreenProps) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-lg border bg-card text-muted-foreground',
        className
      )}
    >
      <TopographyBackground
        aria-hidden
        className='absolute inset-0 opacity-25'
        levels={12}
        speed={0.4}
        interactive={false}
      />
      <div className='relative size-full'>{children}</div>
    </div>
  );
}
