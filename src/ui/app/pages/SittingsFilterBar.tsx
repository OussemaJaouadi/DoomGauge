// Filter strip for Sittings: signal filter chips with live counts + color-coded platform toggles.

import { PLATFORMS, type Platform } from '../../../shared/visit';
import { copy } from '../../copy';
import { cn } from '../../lib/cn';
import { PlatformIcon } from '../platformMarks';

export type SignalFilter = 'all' | 'pulls' | 'rebounds' | 'hops' | 'late';

export interface SignalCounts {
  all: number;
  pulls: number;
  rebounds: number;
  hops: number;
  late: number;
}

interface SittingsFilterBarProps {
  signalFilter: SignalFilter;
  counts: SignalCounts;
  platform?: Platform;
  onSignalFilter: (next: SignalFilter) => void;
  onPlatform: (platform?: Platform) => void;
}

export function SittingsFilterBar({ signalFilter, counts, platform, onSignalFilter, onPlatform }: SittingsFilterBarProps) {
  const signalChips: readonly { id: SignalFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'pulls', label: 'Deep pulls', count: counts.pulls },
    { id: 'rebounds', label: 'Rebounds', count: counts.rebounds },
    { id: 'hops', label: 'App hops', count: counts.hops },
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
              className={cn(
                'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[3px] border px-2.5 transition-colors disabled:cursor-default disabled:opacity-40 motion-reduce:transition-none',
                active ? 'border-foreground bg-foreground font-medium text-background' : 'border-border text-muted-foreground hover:border-border-strong hover:text-foreground',
              )}
            >
              <span>{chip.label}</span>
              <span className={cn('font-mono text-[11px]', active ? 'opacity-80' : 'text-muted-foreground')}>{chip.count}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Platform">
        <button
          type="button"
          onClick={() => onPlatform(undefined)}
          aria-pressed={platform === undefined}
          className={cn(
            'inline-flex h-7 cursor-pointer items-center rounded-[3px] border px-2.5 transition-colors motion-reduce:transition-none',
            platform === undefined ? 'border-foreground bg-surface font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          All apps
        </button>
        {PLATFORMS.map((entry) => (
          <button
            key={entry}
            type="button"
            onClick={() => onPlatform(entry)}
            aria-pressed={platform === entry}
            className={cn(
              'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[3px] border px-2.5 transition-colors motion-reduce:transition-none',
              platform === entry ? 'border-foreground bg-surface font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            <PlatformIcon platform={entry} size={13} />
            <span>{copy.platforms[entry]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
