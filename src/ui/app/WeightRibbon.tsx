// The Weight Ribbon and 7-day stacked mini-ribbons: shared across the Today view and Popup.
// Every sitting block is proportional to its active duration; bottom fill = watched (>=10s),
// upper strata = skipped (<10s), cobalt = deep pull (>=15m), vermilion = past wind-down.

import { localMidnight } from '../../shared/time';
import type { DayWeight, SittingWeight } from '../analysis/weight';
import { formatClock, formatDuration } from '../format';
import { cn } from '../lib/cn';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface WeightRibbonProps {
  day: DayWeight;
  selectedId?: string;
  onSelect: (id: string) => void;
  height?: number;
  compact?: boolean;
}

export function WeightRibbon({ day, selectedId, onSelect, height = 132, compact = false }: WeightRibbonProps) {
  if (day.sittings.length === 0 || day.totalMs <= 0) {
    return (
      <div
        className="flex w-full items-center justify-center border-y text-sm text-muted-foreground"
        style={{ height }}
        role="img"
        aria-label="No reel sittings recorded"
      >
        No sittings recorded for this day.
      </div>
    );
  }
  const activeId = selectedId ?? day.longestPull?.run.id ?? day.sittings[day.sittings.length - 1]!.run.id;
  return (
    <div className="flex w-full flex-col gap-1.5">
      <div className="flex w-full items-end gap-1" style={{ height }} role="group" aria-label="Proportional sittings ribbon">
        {day.sittings.map((sitting) => {
          const share = Math.max(0.035, sitting.run.activeMs / day.totalMs);
          const watchedShare = sitting.run.activeMs > 0 ? sitting.watchedMs / sitting.run.activeMs : 0;
          const selected = sitting.run.id === activeId;
          const watchedBg = sitting.isDeepPull ? 'bg-pull-watched' : 'bg-watched';
          const skippedBg = sitting.isDeepPull ? 'bg-pull-skipped' : 'bg-skipped';
          return (
            <button
              key={sitting.run.id}
              type="button"
              onClick={() => onSelect(sitting.run.id)}
              aria-pressed={selected}
              aria-label={`${formatClock(sitting.run.start)} ${formatDuration(sitting.run.activeMs)}`}
              style={{ flex: `${share} 1 0%` }}
              className={cn(
                'group relative flex h-full min-w-[14px] cursor-pointer flex-col justify-end overflow-hidden outline-none transition-opacity duration-150 motion-reduce:transition-none',
                skippedBg,
                selected ? 'opacity-100' : 'opacity-85 hover:opacity-100',
              )}
            >
              {sitting.pastWindDown ? (
                <span
                  className="pointer-events-none absolute top-0 z-10 h-[2px] bg-bedtime"
                  style={{
                    left: sitting.windDownCutFraction !== undefined ? `${sitting.windDownCutFraction * 100}%` : '0%',
                    right: '0%',
                  }}
                  aria-hidden="true"
                />
              ) : null}
              {sitting.windDownCutFraction !== undefined ? (
                <span
                  className="pointer-events-none absolute inset-y-0 z-10 w-px bg-bedtime"
                  style={{ left: `${sitting.windDownCutFraction * 100}%` }}
                  aria-hidden="true"
                />
              ) : null}
              <span
                className={cn('block w-full transition-[height] duration-300 motion-reduce:transition-none', watchedBg)}
                style={{ height: `${Math.round(watchedShare * 100)}%` }}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
      <div className="flex w-full gap-1">
        {day.sittings.map((sitting) => {
          const share = Math.max(0.035, sitting.run.activeMs / day.totalMs);
          const selected = sitting.run.id === activeId;
          return (
            <button
              key={sitting.run.id}
              type="button"
              onClick={() => onSelect(sitting.run.id)}
              style={{ flex: `${share} 1 0%` }}
              className={cn(
                'min-w-[14px] cursor-pointer truncate border-t-2 pt-1 text-left font-mono outline-none transition-colors duration-150 motion-reduce:transition-none',
                compact ? 'text-[10px]' : 'text-xs',
                selected
                  ? sitting.isDeepPull
                    ? 'border-pull-watched text-pull-watched'
                    : 'border-foreground text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              {formatDuration(sitting.run.activeMs)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface WeekMiniRibbonsProps {
  days: DayWeight[];
  selectedDate: string;
  onSelectDate?: (date: string) => void;
  height?: number;
}

export function WeekMiniRibbons({ days, selectedDate, onSelectDate, height = 84 }: WeekMiniRibbonsProps) {
  const maxMs = Math.max(1, ...days.map((day) => day.totalMs));
  return (
    <div className="grid grid-cols-7 gap-2" role="group" aria-label="Last seven days proportional weights">
      {days.map((day) => {
        const active = day.date === selectedDate;
        const barH = day.totalMs > 0 ? Math.max(6, Math.round((day.totalMs / maxMs) * height)) : 2;
        const weekday = WEEKDAYS[localMidnight(day.date).getDay()]!;
        const inner = (
          <>
            <span className="flex w-full flex-col justify-end" style={{ height }}>
              {day.sittings.length > 0 ? (
                <span className="flex w-full flex-col-reverse gap-[2px] overflow-hidden" style={{ height: barH }}>
                  {day.sittings.map((sitting) => {
                    const share = sitting.run.activeMs / Math.max(1, day.totalMs);
                    return (
                      <span
                        key={sitting.run.id}
                        style={{ flex: `${Math.max(0.06, share)} 1 0%` }}
                        className={cn(
                          'block w-full',
                          sitting.isDeepPull
                            ? 'bg-pull-watched'
                            : active
                              ? 'bg-watched'
                              : 'bg-muted-foreground/60',
                          sitting.pastWindDown && 'border-t-2 border-bedtime',
                        )}
                      />
                    );
                  })}
                </span>
              ) : (
                <span className="block h-[2px] w-full bg-border" />
              )}
            </span>
            <span className={cn('mt-1.5 block font-mono text-xs', active ? 'font-medium text-foreground' : 'text-muted-foreground')}>{weekday}</span>
            <span className={cn('block font-mono text-[11px]', active ? 'text-foreground' : 'text-muted-foreground')}>{day.totalMs > 0 ? formatDuration(day.totalMs) : '0m'}</span>
            <span className={cn('mt-1 block h-[2px] w-full', active ? 'bg-foreground' : 'bg-transparent')} aria-hidden="true" />
          </>
        );
        return onSelectDate ? (
          <button
            key={day.date}
            type="button"
            onClick={() => onSelectDate(day.date)}
            aria-pressed={active}
            className="flex cursor-pointer flex-col text-left outline-none transition-opacity duration-150 hover:opacity-100 motion-reduce:transition-none"
          >
            {inner}
          </button>
        ) : (
          <div key={day.date} className="flex flex-col text-left">
            {inner}
          </div>
        );
      })}
    </div>
  );
}

export function sittingPlatformLabel(sitting: SittingWeight): string {
  const first = sitting.run.firstPlatform;
  return first === 'youtube' ? 'YouTube' : first === 'instagram' ? 'Instagram' : 'Facebook';
}
