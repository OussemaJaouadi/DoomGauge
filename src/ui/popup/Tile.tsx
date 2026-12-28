// One derived line of the day: a glyph, a number, a label and the owner's baseline. A button that
// lifts on hover, presses on tap, and counts its number in. Plus the 24-cell hour line.

import type { ReactNode } from 'react';

import type { Platform } from '../../shared/visit';
import type { Baseline } from '../analysis/baseline';
import { Tooltip, TooltipContent, TooltipTrigger } from '../components/tooltip';
import { copy } from '../copy';
import { formatDuration } from '../format';
import { BaselineBar, PLATFORM_BG } from '../glyphs';
import { cn } from '../lib/cn';
import { AnimatedNumber, STAGGER_MS } from '../motion';

interface TileProps {
  glyph: ReactNode;
  /** Text to show when there is no numeric value, e.g. a dash or "3 runs". */
  number: string;
  /** When given, the number counts in and eases between refreshes. */
  numeric?: { value: number; format: (value: number) => string };
  label: string;
  value?: number;
  baseline?: Baseline;
  baselineLabel: string;
  name: string;
  index: number;
  /** The two leading tiles: bigger number, taller glyph. */
  lead?: boolean;
  onClick: () => void;
}

export function Tile({ glyph, number, numeric, label, value, baseline, baselineLabel, name, index, lead = false, onClick }: TileProps) {
  return (
    <button
      type="button"
      className={cn(
        'flex min-w-0 cursor-pointer flex-col gap-1 rounded-md border bg-card p-2.5 pb-2 text-left text-card-foreground outline-none',
        'animate-in fade-in-0 slide-in-from-bottom-1 duration-200 fill-mode-both',
        'transition-[border-color,background-color,transform] duration-150 hover:-translate-y-px hover:border-muted-foreground hover:bg-accent/50 active:scale-[0.975]',
        'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:animate-none motion-reduce:transition-none',
      )}
      style={{ animationDelay: `${80 + index * STAGGER_MS}ms` }}
      onClick={onClick}
      aria-label={copy.popup.tiles.open(name)}
    >
      <span className="flex items-center justify-between gap-2">
        <span className={cn('truncate font-mono font-medium leading-tight', lead ? 'text-2xl' : 'text-lg')}>
          {numeric ? <AnimatedNumber value={numeric.value} format={numeric.format} /> : number}
        </span>
        <span className={cn('inline-flex flex-none items-center justify-center', lead ? 'h-10' : 'size-8')} aria-hidden="true">{glyph}</span>
      </span>
      <span className="line-clamp-2 min-h-[2.2em] text-xs leading-[1.1] text-muted-foreground">{label}</span>
      <BaselineBar value={value} baseline={baseline} label={baselineLabel} className="h-2" />
    </button>
  );
}

interface HourLineProps {
  cells: (Platform | undefined)[];
  hours: number[];
  currentHour: number;
  onClick: () => void;
}

/** 24 cells, each the platform with the most active time in that hour. Cells light up left to right. */
export function HourLine({ cells, hours, currentHour, onClick }: HourLineProps) {
  return (
    <button type="button" className="hour-grid h-[18px] cursor-pointer gap-0.5 rounded-sm p-0 outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={onClick} aria-label={copy.popup.tiles.hourLine}>
      {cells.map((platform, hour) => (
        <Tooltip key={hour}>
          <TooltipTrigger asChild>
            <span
              className={cn(
                'block rounded-[1px] transition-transform duration-150 hover:scale-y-125 motion-reduce:transition-none',
                platform ? PLATFORM_BG[platform] : 'bg-border',
                hour === currentHour && 'ring-1 ring-inset ring-foreground',
              )}
            />
          </TooltipTrigger>
          <TooltipContent>{`${String(hour).padStart(2, '0')}:00 · ${platform ? copy.platforms[platform] : copy.unknown} · ${formatDuration(hours[hour] ?? 0)}`}</TooltipContent>
        </Tooltip>
      ))}
    </button>
  );
}
