'use client';

import { useEffect, useState } from 'react';

/** Thin accent bar at the very top of the landing page, tracking scroll progress. */
export function ScrollProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div
      className='pointer-events-none fixed top-0 right-0 left-0 z-[60] h-0.5
        bg-transparent'
      role='progressbar'
      aria-hidden
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
    >
      <div
        className='h-full origin-left bg-[var(--scope-trace)]'
        style={{ transform: `scaleX(${progress})` }}
      />
    </div>
  );
}
