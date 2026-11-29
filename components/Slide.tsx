import { cn } from '@/lib/utils';

interface SlideProps {
  /** Anchor id, also used by `SlideDots`. */
  id: string;
  /** Accessible name for the section. */
  label: string;
  children: React.ReactNode;
  /** Tinted background, to tell neighbouring slides apart. */
  muted?: boolean;
  className?: string;
}

/**
 * A full-screen section that page scrolling snaps to. Put slides inside a
 * `SlideDeck` element (`.slide-deck`) to turn snapping on for the page.
 */
export function Slide({ id, label, children, muted, className }: SlideProps) {
  return (
    <section
      id={id}
      aria-label={label}
      className={cn(
        'relative flex min-h-svh snap-start snap-always items-center',
        muted && 'border-y bg-muted/40',
        className
      )}
    >
      <div className='mx-auto w-full max-w-6xl px-4 pt-24 pb-16 sm:px-6 lg:px-8'>
        {children}
      </div>
    </section>
  );
}

/** Wraps a page made of `Slide`s and turns on scroll snapping while it's shown. */
export function SlideDeck({ children }: { children: React.ReactNode }) {
  return <div className='slide-deck relative overflow-x-clip'>{children}</div>;
}
