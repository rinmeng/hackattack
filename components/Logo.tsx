import Link from 'next/link';
import { MoonStar } from 'lucide-react';

import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';

interface LogoProps {
  className?: string;
  iconSize?: number;
  showText?: boolean;
  onClick?: () => void;
}

export function Logo({ className, iconSize = 20, showText = true, onClick }: LogoProps) {
  return (
    <Button
      variant='link'
      className='m-0 p-0 text-foreground hover:no-underline'
      nativeButton={false}
      render={
        <Link
          href='/'
          className={cn('flex items-center gap-2', className)}
          onClick={onClick}
        />
      }
    >
      <MoonStar size={iconSize} style={{ width: iconSize, height: iconSize }} />
      {showText && <span className='font-semibold tracking-tight'>Night Watch</span>}
    </Button>
  );
}
