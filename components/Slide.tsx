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
 * A section that page scrolling snaps to. Where the screen is big enough
 * (`slide-lock`, see globals.css) it is exactly one screen tall, so every slide
 * lines up with the snap points; elsewhere it grows with its content.
 * The top padding clears the fixed navbar (64px), and content is centred below it.
 */
export function Slide({ id, label, children, muted, className }: SlideProps) {
  return (
    <section
      id={id}
      aria-label={label}
      className={cn(
        'relative flex min-h-svh snap-start snap-always flex-col pt-16',
        'slide-lock:h-svh slide-lock:min-h-0 slide-lock:overflow-hidden',
        muted && 'bg-muted/40',
        className
      )}
    >
      <div
        className='mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-10
          sm:px-6 lg:px-8 slide-lock:py-6'
      >
        {children}
      </div>
    </section>
  );
}

/** Wraps a page made of `Slide`s and turns on scroll snapping while it's shown. */
export function SlideDeck({ children }: { children: React.ReactNode }) {
  return <div className='slide-deck relative overflow-x-clip'>{children}</div>;
}
