// Unified filter strip for Sittings: signal chips with live counts + color-coded platform chips
// sharing one consistent active-chip visual language.

import { PLATFORMS, type Platform } from '../../../shared/visit';
import { copy } from '../../copy';
import { cn } from '../../lib/cn';
import { PlatformIcon } from '../platformMarks';

export type SignalFilter = 'all' | 'pulls' | 'hunting' | 'rebounds' | 'hops' | 'late';

export interface SignalCounts {
  all: number;
  pulls: number;
  hunting: number;
  rebounds: number;
  hops: number;
  late: number;
}

interface SittingsFilterBarProps {
  signalFilter: SignalFilter;
  counts: SignalCounts;
  platform?: Platform;
  platforms?: readonly Platform[];
  onSignalFilter: (next: SignalFilter) => void;
  onPlatform: (platform?: Platform) => void;
}

const CHIP_BASE = 'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[4px] border px-2.5 transition-colors disabled:cursor-default disabled:opacity-40 motion-reduce:transition-none';
const CHIP_ACTIVE = 'border-foreground bg-foreground font-medium text-background';
const CHIP_IDLE = 'border-border text-muted-foreground hover:border-border-strong hover:text-foreground';

export function SittingsFilterBar({ signalFilter, counts, platform, platforms = PLATFORMS, onSignalFilter, onPlatform }: SittingsFilterBarProps) {
  const signalChips: readonly { id: SignalFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'pulls', label: 'Long sittings', count: counts.pulls },
    { id: 'hunting', label: 'Rapid skip', count: counts.hunting },
    { id: 'rebounds', label: 'Returns', count: counts.rebounds },
    { id: 'hops', label: 'App switches', count: counts.hops },
    { id: 'late', label: 'Late', count: counts.late },
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by signal">
        {signalChips.map((chip) => {
          const active = signalFilter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => onSignalFilter(chip.id)}
              aria-pressed={active}
              disabled={chip.id !== 'all' && chip.count === 0}
              className={cn(CHIP_BASE, active ? CHIP_ACTIVE : CHIP_IDLE)}
            >
              <span>{chip.label}</span>
              <span className={cn('text-[11px] tabular-nums', active ? 'opacity-80' : 'text-muted-foreground')}>{chip.count}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Platform">
        <button
          type="button"
          onClick={() => onPlatform(undefined)}
          aria-pressed={platform === undefined}
          className={cn(CHIP_BASE, platform === undefined ? CHIP_ACTIVE : CHIP_IDLE)}
        >
          All apps
        </button>
        {platforms.map((entry) => {
          const active = platform === entry;
          return (
            <button
              key={entry}
              type="button"
              onClick={() => onPlatform(entry)}
              aria-pressed={active}
              className={cn(CHIP_BASE, active ? CHIP_ACTIVE : CHIP_IDLE)}
            >
              <PlatformIcon platform={entry} size={13} />
              <span>{copy.platforms[entry]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
