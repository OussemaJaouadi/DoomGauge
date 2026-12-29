// The Weight Ribbon (Weight <-> 24h Clock toggle + 6% Ghost Weekday Baseline).
// Shared across Today and Popup; WeekMiniRibbons lives in `WeekMiniRibbons.tsx`.

import { localMidnight } from '../../shared/time';
import type { Platform } from '../../shared/visit';
import type { WeekdayBaseline } from '../analysis/baselines';
import type { DayWeight, SittingWeight } from '../analysis/weight';
import { formatClock, formatDuration } from '../format';
import { cn } from '../lib/cn';

export { WeekMiniRibbons } from './WeekMiniRibbons';

const DAY_MS = 24 * 60 * 60_000;
const CLOCK_LABELS = ['00', '06', '12', '18', '24'];

export type RibbonMode = 'weight' | 'clock';

interface WeightRibbonProps {
  day: DayWeight;
  selectedId?: string;
  onSelect: (id: string) => void;
  height?: number;
  compact?: boolean;
  mode?: RibbonMode;
  baseline?: WeekdayBaseline;
}

function platformShort(platform: Platform): string {
  return platform === 'youtube' ? 'YouTube' : platform === 'instagram' ? 'Instagram' : 'Facebook';
}

export function sittingPlatformLabel(sitting: SittingWeight): string {
  const unique = sitting.run.platforms;
  if (unique.length <= 1) return platformShort(sitting.run.firstPlatform);
  return unique.map((p) => (p === 'youtube' ? 'YT' : p === 'instagram' ? 'IG' : 'FB')).join(' → ');
}

function ClockRibbon({
  day,
  selectedId,
  onSelect,
  height,
  baseline,
}: Required<Pick<WeightRibbonProps, 'day' | 'onSelect' | 'height'>> & { selectedId?: string; baseline?: WeekdayBaseline }) {
  const midnight = localMidnight(day.date).getTime();
  const activeId = selectedId ?? day.longestPull?.run.id ?? day.sittings[day.sittings.length - 1]?.run.id;
  const maxHour = baseline ? Math.max(1, ...baseline.hourMedians) : 1;

  return (
    <div className="flex w-full flex-col gap-1.5">
      <div className="relative w-full border-y" style={{ height }} role="group" aria-label="24-hour clock sittings ribbon">
        {baseline ? (
          <div className="pointer-events-none absolute inset-0 flex items-end" aria-hidden="true">
            {baseline.hourMedians.map((ms, hour) => (
              <span key={hour} className="flex-1 bg-foreground/[0.06]" style={{ height: `${Math.round((ms / maxHour) * 70)}%` }} />
            ))}
          </div>
        ) : null}
        {day.sittings.map((sitting) => {
          const leftPct = Math.max(0, Math.min(99, ((sitting.run.start - midnight) / DAY_MS) * 100));
          const widthPct = Math.max(0.9, Math.min(100 - leftPct, (sitting.run.wallMs / DAY_MS) * 100));
          const watchedShare = sitting.run.activeMs > 0 ? sitting.watchedMs / sitting.run.activeMs : 0;
          const selected = sitting.run.id === activeId;
          return (
            <button
              key={sitting.run.id}
              type="button"
              onClick={() => onSelect(sitting.run.id)}
              aria-pressed={selected}
              aria-label={`${formatClock(sitting.run.start)} ${formatDuration(sitting.run.activeMs)}`}
              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
              className={cn(
                'absolute bottom-0 top-1 flex min-w-[6px] cursor-pointer flex-col justify-end overflow-hidden outline-none transition-opacity duration-150 motion-reduce:transition-none',
                sitting.isDeepPull ? 'bg-pull-skipped' : 'bg-skipped',
                selected ? 'z-20 ring-1 ring-foreground opacity-100' : 'z-10 opacity-85 hover:opacity-100',
              )}
            >
              {sitting.pastWindDown ? <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-bedtime" aria-hidden="true" /> : null}
              <span className={cn('block w-full', sitting.isDeepPull ? 'bg-pull-watched' : 'bg-watched')} style={{ height: `${Math.round(watchedShare * 100)}%` }} aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <div className="flex w-full justify-between font-mono text-[10px] text-muted-foreground">
        {CLOCK_LABELS.map((tick) => <span key={tick}>{tick}:00</span>)}
      </div>
    </div>
  );
}

export function WeightRibbon({ day, selectedId, onSelect, height = 132, compact = false, mode = 'weight', baseline }: WeightRibbonProps) {
  if (day.sittings.length === 0 || day.totalMs <= 0) {
    return (
      <div className="flex w-full items-center justify-center border-y text-sm text-muted-foreground" style={{ height }} role="img" aria-label="No reel sittings recorded">
        No sittings recorded for this day.
      </div>
    );
  }
  if (mode === 'clock') {
    return <ClockRibbon day={day} selectedId={selectedId} onSelect={onSelect} height={height} baseline={baseline} />;
  }
  const activeId = selectedId ?? day.longestPull?.run.id ?? day.sittings[day.sittings.length - 1]!.run.id;
  return (
    <div className="flex w-full flex-col gap-1.5">
      <div className="flex w-full items-end gap-1" style={{ height }} role="group" aria-label="Proportional sittings ribbon">
        {day.sittings.map((sitting) => {
          const share = Math.max(0.035, sitting.run.activeMs / day.totalMs);
          const watchedShare = sitting.run.activeMs > 0 ? sitting.watchedMs / sitting.run.activeMs : 0;
          const selected = sitting.run.id === activeId;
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
                sitting.isDeepPull ? 'bg-pull-skipped' : 'bg-skipped',
                selected ? 'opacity-100' : 'opacity-85 hover:opacity-100',
              )}
            >
              {sitting.pastWindDown ? (
                <span
                  className="pointer-events-none absolute top-0 z-10 h-[2px] bg-bedtime"
                  style={{ left: sitting.windDownCutFraction !== undefined ? `${sitting.windDownCutFraction * 100}%` : '0%', right: '0%' }}
                  aria-hidden="true"
                />
              ) : null}
              {sitting.run.hops.map((hop, idx) => (
                <span key={idx} className="pointer-events-none absolute inset-y-0 z-10 w-px bg-background/80" style={{ left: `${Math.round(hop.at * 100)}%` }} aria-hidden="true" />
              ))}
              <span
                className={cn('block w-full transition-[height] duration-300 motion-reduce:transition-none', sitting.isDeepPull ? 'bg-pull-watched' : 'bg-watched')}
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
                  ? sitting.isDeepPull ? 'border-pull-watched text-pull-watched' : 'border-foreground text-foreground'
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
