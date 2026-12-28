// A definition behind a small mark: the rule in one line, shown on hover or focus.

import { Info } from 'lucide-react';

import { Tooltip, TooltipContent, TooltipTrigger } from '../components/tooltip';
import { cn } from '../lib/cn';

interface HintProps {
  text: string;
  className?: string;
}

export function Hint({ text, className }: HintProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={cn('inline-flex size-5 cursor-help items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none', className)}
          aria-label={text}
        >
          <Info className="size-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-80 text-sm leading-snug">{text}</TooltipContent>
    </Tooltip>
  );
}
