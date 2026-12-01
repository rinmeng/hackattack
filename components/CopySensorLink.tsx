'use client';

import { useState } from 'react';

import { Check, Link2 } from 'lucide-react';

import { Button } from '@/components/ui';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

/** Copies the /sensor URL and shows a checkmark + toast. */
export function CopySensorLink({
  className,
  size = 'default',
  variant = 'outline',
}: {
  className?: string;
  size?: 'default' | 'sm' | 'lg' | 'xs';
  variant?: 'outline' | 'secondary' | 'ghost';
}) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    const url = `${window.location.origin}/sensor`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      toast.error('Could not copy the link. Copy the address bar from /sensor instead.');
      return;
    }
    setCopied(true);
    toast.success('Sensor link copied. Open it on a spare phone or laptop.');
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Button
      type='button'
      size={size}
      variant={variant}
      className={cn(className)}
      onClick={() => void copy()}
      aria-live='polite'
    >
      {copied ? <Check className='step-pop' /> : <Link2 />}
      {copied ? 'Copied!' : 'Copy sensor link'}
    </Button>
  );
}
