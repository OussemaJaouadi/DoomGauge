// One instrument: a number, its glyph, a label, the owner's baseline bar and rank. A button that
// opens the evidence behind it.

import type { ReactNode } from 'react';

import { percentileOf, type Baseline } from '../analysis/baseline';
import { copy } from '../copy';
import { BaselineBar } from '../glyphs';
import { cn } from '../lib/cn';
import { AnimatedNumber } from '../motion';
import { Hint } from './Hint';

interface InstrumentProps {
  glyph?: ReactNode;
  value?: number;
  format: (value: number) => string;
  /** Shown when `value` is undefined. */
  fallback?: string;
  label: string;
  baseline?: Baseline;
  baselineFormat?: (value: number) => string;
  onOpen?: () => void;
  className?: string;
}

export function Instrument({ glyph, value, format, fallback = copy.popup.tiles.dash, label, baseline, baselineFormat = format, onOpen, className }: InstrumentProps) {
  const rank = value !== undefined && baseline ? percentileOf(value, baseline) : undefined;
  const Tag = onOpen ? 'button' : 'div';
  return (
    <Tag
      type={onOpen ? 'button' : undefined}
      onClick={onOpen}
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-md border border-transparent p-2 text-left text-foreground outline-none',
        onOpen && 'cursor-pointer transition-[border-color,background-color] duration-150 hover:border-border hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
        className,
      )}
    >
      <span className="flex items-center justify-between gap-3">
        <span className="truncate font-mono text-3xl font-medium leading-none">{value === undefined ? fallback : <AnimatedNumber value={value} format={format} />}</span>
        {glyph ? <span className="inline-flex size-14 flex-none items-center justify-center" aria-hidden="true">{glyph}</span> : null}
      </span>
      <span className="truncate text-sm text-muted-foreground">{label}</span>
      <BaselineBar value={value} baseline={baseline} label={baseline ? copy.baseline.range(baselineFormat(baseline.min), baselineFormat(baseline.max)) : ''} />
      <span className="h-3 font-mono text-xs text-muted-foreground">{rank !== undefined ? copy.app.percentile(rank) : ''}</span>
    </Tag>
  );
}

interface BlockProps {
  title: string;
  /** The rule or definition, behind a Hint mark. */
  hint?: string;
  /** A short fact shown beside the title, e.g. a count or a median. */
  aside?: string;
  children: ReactNode;
  className?: string;
}

export function Block({ title, hint, aside, children, className }: BlockProps) {
  return (
    <section className={cn('flex min-w-0 flex-col gap-3', className)}>
      <h2 className="m-0 flex items-center gap-2 text-lg font-semibold">
        <span>{title}</span>
        {hint ? <Hint text={hint} /> : null}
        {aside ? <span className="ml-1 text-sm font-normal text-muted-foreground">{aside}</span> : null}
      </h2>
      {children}
    </section>
  );
}
