// The Weight Ribbon (Weight <-> 24h Attention Tape with witnessed quiet focus stretches).
// One unit per channel: bar width = active ms, fill = clean break vs hunting vs >=15m deep pull,
// top hairline = past wind-down, bottom rail = platform pigment. (<3s counts live in SparkStrip.)

import { localMidnight } from '../../shared/time';
import type { Platform } from '../../shared/visit';
import type { WeekdayBaseline } from '../analysis/baselines';
import { isHuntingSitting, type FocusStretch } from '../analysis/sittingState';
import type { SittingWeight } from '../analysis/sittingWeight';
import type { DayWeight } from '../analysis/weight';
import { copy } from '../copy';
import { formatClock, formatDuration } from '../format';
import { cn } from '../lib/cn';
import type { RibbonMode } from '../settings';
import { PlatformIcon, platformColor } from './platformMarks';

const DAY_MS = 24 * 60 * 60_000;
const CLOCK_LABELS = ['00', '06', '12', '18', '24'];

interface WeightRibbonProps {
  day: DayWeight;
  selectedId?: string;
  onSelect: (id: string) => void;
  height?: number;
  compact?: boolean;
  mode?: RibbonMode;
  baseline?: WeekdayBaseline;
  focusStretches?: FocusStretch[];
}

export function sittingPlatformLabel(sitting: SittingWeight): string {
  const unique = sitting.run.platforms;
  if (unique.length <= 1) return copy.platforms[sitting.run.firstPlatform];
  return unique.map((p) => (p === 'youtube' ? 'YT' : p === 'instagram' ? 'IG' : 'FB')).join(' → ');
}

function sittingBarColor(sitting: SittingWeight): string {
  if (sitting.isDeepPull) return 'var(--pull-watched)';
  if (isHuntingSitting(sitting)) return 'var(--hunting)';
  return 'var(--watched)';
}

function PlatformRail({ platforms }: { platforms: Platform[] }) {
  return (
    <span className="pointer-events-none flex h-[3px] w-full shrink-0" aria-hidden="true">
      {platforms.map((p, idx) => (
        <span key={`${p}-${idx}`} className="flex-1" style={{ background: platformColor(p) }} />
      ))}
    </span>
  );
}

function ClockRibbon({
  day,
  selectedId,
  onSelect,
  height,
  baseline,
  focusStretches,
}: Required<Pick<WeightRibbonProps, 'day' | 'onSelect' | 'height'>> & {
  selectedId?: string;
  baseline?: WeekdayBaseline;
  focusStretches?: FocusStretch[];
}) {
  const midnight = localMidnight(day.date).getTime();
  const activeId = selectedId ?? day.longestPull?.run.id ?? day.sittings[day.sittings.length - 1]?.run.id;
  const maxHour = baseline ? Math.max(1, ...baseline.hourMedians) : 1;

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="relative w-full overflow-hidden rounded-[8px] border bg-accent/25" style={{ height }} role="group" aria-label="24-hour attention tape">
        {([25, 50, 75] as const).map((pct) => (
          <span key={pct} style={{ left: `${pct}%` }} className="pointer-events-none absolute inset-y-0 w-px bg-border/60" aria-hidden="true" />
        ))}
        {baseline ? (
          <div className="pointer-events-none absolute inset-0 flex items-end" aria-hidden="true">
            {baseline.hourMedians.map((ms, hour) => (
              <span key={hour} className="flex-1 bg-foreground/[0.06]" style={{ height: `${Math.round((ms / maxHour) * 72)}%` }} />
            ))}
          </div>
        ) : null}
        {focusStretches?.map((stretch, idx) => {
          const left = Math.max(0, Math.min(100, ((stretch.start - midnight) / DAY_MS) * 100));
          const width = Math.max(0.4, Math.min(100 - left, (stretch.durationMs / DAY_MS) * 100));
          return (
            <span
              key={idx}
              style={{ left: `${left}%`, width: `${width}%`, background: 'var(--focus-stretch)' }}
              className="pointer-events-none absolute bottom-0 top-0"
              aria-hidden="true"
            />
          );
        })}
        {day.sittings.map((sitting) => {
          const leftPct = Math.max(0, Math.min(99, ((sitting.run.start - midnight) / DAY_MS) * 100));
          const widthPct = Math.max(0.9, Math.min(100 - leftPct, (sitting.run.wallMs / DAY_MS) * 100));
          const selected = sitting.run.id === activeId;
          return (
            <button
              key={sitting.run.id}
              type="button"
              onClick={() => onSelect(sitting.run.id)}
              aria-pressed={selected}
              aria-label={`${formatClock(sitting.run.start)} ${sittingPlatformLabel(sitting)} ${formatDuration(sitting.run.activeMs)}`}
              style={{ left: `${leftPct}%`, width: `${widthPct}%`, background: sittingBarColor(sitting) }}
              className={cn(
                'absolute bottom-1 top-1 flex min-w-[8px] cursor-pointer flex-col justify-end overflow-hidden rounded-[4px] ring-1 ring-inset ring-black/15 transition-opacity duration-150 motion-reduce:transition-none',
                selected ? 'z-20 ring-2 ring-foreground opacity-100' : 'z-10 opacity-85 hover:opacity-100',
              )}
            >
              {sitting.pastWindDown ? <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-bedtime" aria-hidden="true" /> : null}
              <PlatformRail platforms={sitting.run.platforms} />
            </button>
          );
        })}
      </div>
      <div className="flex w-full items-baseline justify-between px-0.5 font-mono text-[11px] text-muted-foreground">
        {CLOCK_LABELS.map((tick) => <span key={tick}>{tick}:00</span>)}
      </div>
      {focusStretches && focusStretches.length > 0 ? (
        <span className="text-[11px] text-muted-foreground">
          Soft green bands: Chrome open with zero reels.
        </span>
      ) : baseline ? (
        <span className="text-[11px] text-muted-foreground">
          Shaded backdrop: relative hourly shape of your typical weekday ({baseline.sampleDays}w median).
        </span>
      ) : null}
    </div>
  );
}

export function WeightRibbon({ day, selectedId, onSelect, height = 132, compact = false, mode = 'weight', baseline, focusStretches }: WeightRibbonProps) {
  if (day.sittings.length === 0 || day.totalMs <= 0) {
    return (
      <div className="flex w-full items-center justify-center border-y text-sm text-muted-foreground" style={{ height }} role="img" aria-label="No reel sittings recorded">
        No sittings recorded for this day.
      </div>
    );
  }
  if (mode === 'clock') {
    return <ClockRibbon day={day} selectedId={selectedId} onSelect={onSelect} height={height} baseline={baseline} focusStretches={focusStretches} />;
  }
  const activeId = selectedId ?? day.longestPull?.run.id ?? day.sittings[day.sittings.length - 1]!.run.id;
  return (
    <div className="flex w-full items-stretch gap-2 overflow-x-auto pb-1" role="group" aria-label="Proportional sittings ribbon">
      {day.sittings.map((sitting) => {
        const share = Math.max(0.045, sitting.run.activeMs / day.totalMs);
        const selected = sitting.run.id === activeId;
        const showMeta = !compact && share >= 0.13;
        return (
          <button
            key={sitting.run.id}
            type="button"
            onClick={() => onSelect(sitting.run.id)}
            aria-pressed={selected}
            aria-label={`${formatClock(sitting.run.start)} ${sittingPlatformLabel(sitting)} ${formatDuration(sitting.run.activeMs)}`}
            style={{ flex: `${share} 1 0%` }}
            className="group flex min-w-[20px] cursor-pointer flex-col gap-2 text-left"
          >
            <span
              style={{ height, background: sittingBarColor(sitting), boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18)' }}
              className={cn(
                'relative flex w-full flex-col justify-between overflow-hidden rounded-[7px] transition-[opacity,transform,box-shadow] duration-150 motion-reduce:transition-none',
                selected ? 'opacity-100 ring-2 ring-foreground ring-offset-2 ring-offset-background' : 'opacity-82 ring-1 ring-inset ring-black/15 group-hover:opacity-100',
              )}
            >
              <span className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.08] via-transparent to-black/20" aria-hidden="true" />
              {sitting.pastWindDown ? (
                <span
                  className="pointer-events-none absolute top-0 z-10 h-[3px] bg-bedtime"
                  style={{ left: sitting.windDownCutFraction !== undefined ? `${sitting.windDownCutFraction * 100}%` : '0%', right: '0%' }}
                  aria-hidden="true"
                />
              ) : null}
              {sitting.run.hops.map((hop, idx) => (
                <span key={idx} className="pointer-events-none absolute inset-y-0 z-10 w-[1.5px] bg-white/75" style={{ left: `${Math.round(hop.at * 100)}%` }} aria-hidden="true" />
              ))}
              {showMeta ? (
                <span className="relative z-10 flex items-center justify-between gap-1.5 px-2.5 pt-2.5" aria-hidden="true">
                  <span className="inline-flex items-center gap-1 rounded-[4px] bg-black/55 px-1.5 py-0.5 font-mono text-[11px] leading-none text-white">
                    <PlatformIcon platform={sitting.run.firstPlatform} size={11} />
                    <span>{formatClock(sitting.run.start)}</span>
                  </span>
                  {share >= 0.22 ? (
                    <span className="rounded-[4px] bg-black/50 px-1.5 py-0.5 text-[11px] leading-none text-white/95">
                      {sitting.watchedCount + sitting.fastSkips} reels
                    </span>
                  ) : null}
                </span>
              ) : <span />}
              <PlatformRail platforms={sitting.run.platforms} />
            </span>
            <span
              className={cn(
                'flex w-full items-baseline justify-between gap-1 truncate border-t-2 pt-1 tabular-nums transition-colors duration-150 motion-reduce:transition-none',
                compact ? 'text-[11px]' : 'text-xs',
                selected
                  ? sitting.isDeepPull ? 'border-pull-watched font-medium text-pull-watched' : 'border-foreground font-medium text-foreground'
                  : 'border-transparent text-muted-foreground group-hover:text-foreground',
              )}
            >
              <span className="truncate">{formatDuration(sitting.run.activeMs)}</span>
              {!compact && share >= 0.18 ? (
                <span className="text-[11px] opacity-65">{Math.round((sitting.run.activeMs / day.totalMs) * 100)}%</span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
