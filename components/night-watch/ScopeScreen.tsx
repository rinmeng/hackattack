import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface ScopeScreenProps {
  children: ReactNode;
  className?: string;
}

/**
 * Frame for live plots, on the theme's card colour. The canvas inside reads the
 * `--scope-*` accents from `app/globals.css`.
 */
export function ScopeScreen({ children, className }: ScopeScreenProps) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-lg border bg-card text-muted-foreground',
        className
      )}
    >
      {children}
    </div>
  );
}
