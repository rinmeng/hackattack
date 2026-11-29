import type { ReactNode } from 'react';

import { TopographyBackground } from '@/components/animate-ui/backgrounds/topography';
import { SCOPE } from '@/lib/night-watch/scope-theme';
import { cn } from '@/lib/utils';

interface ScopeScreenProps {
  children: ReactNode;
  className?: string;
}

/**
 * Black instrument card for live plots: a faint, slowly drifting violet terrain behind
 * the canvas, and a soft glow from below. The canvas draws with the `SCOPE` colours.
 */
export function ScopeScreen({ children, className }: ScopeScreenProps) {
  return (
    <div
      className={cn(
        `relative overflow-hidden rounded-xl border border-violet-400/15 bg-[#07060b]
        shadow-[0_10px_40px_-12px_rgba(139,92,246,0.45)]`,
        className
      )}
    >
      <TopographyBackground
        aria-hidden
        className='absolute inset-0 opacity-20'
        lineColor={SCOPE.trace}
        levels={14}
        speed={0.5}
        interactive={false}
      />
      <div
        aria-hidden
        className='pointer-events-none absolute inset-0
          bg-[radial-gradient(ellipse_80%_60%_at_50%_110%,rgba(139,92,246,0.22)_0%,transparent_70%)]'
      />
      <div className='relative size-full'>{children}</div>
    </div>
  );
}
