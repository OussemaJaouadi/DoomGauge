// shadcn skeleton: a pulsing placeholder that keeps the layout still while records load.

import type { ComponentProps } from 'react';

import { cn } from '../lib/cn';

function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="skeleton" className={cn('animate-pulse rounded-md bg-accent motion-reduce:animate-none', className)} aria-hidden="true" {...props} />;
}

export { Skeleton };
