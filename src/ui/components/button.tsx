// shadcn button, trimmed to the variants this extension uses.

import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import type { ComponentProps } from 'react';

import { cn } from '../lib/cn';

const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm transition-[color,background-color,border-color,transform] duration-150 outline-none disabled:pointer-events-none disabled:text-disabled focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 cursor-pointer',
  {
    variants: {
      variant: {
        default: 'border bg-card text-foreground hover:border-muted-foreground hover:bg-accent',
        accent: 'border border-ring bg-card text-foreground hover:bg-accent',
        ghost: 'hover:bg-accent',
        link: 'underline-offset-4 hover:underline text-foreground',
      },
      size: {
        default: 'h-8 px-4',
        sm: 'h-7 px-3 text-sm',
        icon: 'size-8',
        wide: 'h-8 w-full px-4',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

function Button({ className, variant, size, asChild = false, ...props }: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'button';
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };
