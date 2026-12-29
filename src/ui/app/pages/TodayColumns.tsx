// Three borderless columns below the Weight Ribbon:
// 1. Breaks vs. pulls (with proportional split bar), 2. Pull-back & sleep edge (with icons + deltas), 3. Last 7 days.

import { formatWindDownLabel, type DayMarkers } from '../../../shared/mirror';
import type { CircadianAnchor } from '../../analysis/baselines';
import { minutesPastWindDown, type DayWeight } from '../../analysis/weight';
import { formatClock, formatDuration, formatPercent } from '../../format';
import { cn } from '../../lib/cn';
import { WeekMiniRibbons } from '../WeekMiniRibbons';

interface TodayColumnsProps {
  day: DayWeight;
  week: DayWeight[];
  windDownMinutes: number;
  pullThresholdMs: number;
  circadian?: CircadianAnchor;
  markers: DayMarkers;
  onSelectDate: (date: string) => void;
}

export function TodayColumns({ day, week, windDownMinutes, pullThresholdMs, circadian, markers, onSelectDate }: TodayColumnsProps) {
  const windDownLabel = formatWindDownLabel(windDownMinutes);
  const weekTotal = week.reduce((sum, entry) => sum + entry.totalMs, 0);
  const lastSpillMin = day.lastReelEnd !== undefined ? minutesPastWindDown(day.date, day.lastReelEnd, windDownMinutes) : 0;
  const avgPullMs = day.pullsCount > 0 ? Math.round(day.pullsMs / day.pullsCount) : 0;
  const pullMin = Math.round(pullThresholdMs / 60_000);
  const pullPct = day.totalMs > 0 ? Math.round((day.pullsMs / day.totalMs) * 100) : 0;
  const breakPct = day.totalMs > 0 ? 100 - pullPct : 0;
  const driftLabel = circadian?.driftMin !== undefined
    ? `${circadian.driftMin >= 0 ? '+' : ''}${circadian.driftMin}m vs 14d median`
    : undefined;

  return (
    <section className="grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-12">
      <div className="flex flex-col gap-4">
        <h2 className="m-0 text-xs font-normal text-muted-foreground">Breaks vs. pulls</h2>
        {day.totalMs > 0 ? (
          <div className="flex h-2 w-full overflow-hidden rounded-[2px] bg-surface" aria-hidden="true">
            {breakPct > 0 ? <span className="h-full bg-watched" style={{ width: `${breakPct}%` }} /> : null}
            {pullPct > 0 ? <span className="h-full bg-pull-watched" style={{ width: `${pullPct}%` }} /> : null}
          </div>
        ) : null}
        <div className="flex items-baseline justify-between border-b pb-3.5">
          <div className="flex flex-col gap-1">
            <span className="text-2xl font-medium tracking-tight">{day.breaksCount} {day.breaksCount === 1 ? 'break' : 'breaks'}</span>
            <span className="text-xs text-muted-foreground">Under {pullMin}m{day.longestBlur >= 5 ? ` · blur ×${day.longestBlur}` : ''}</span>
          </div>
          <div className="flex flex-col items-end">
            <span className="font-mono text-lg text-foreground">{formatDuration(day.breaksMs)}</span>
            {day.totalMs > 0 ? <span className="font-mono text-[11px] text-muted-foreground">{breakPct}%</span> : null}
          </div>
        </div>
        <div className="flex items-baseline justify-between">
          <div className="flex flex-col gap-1">
            <span className={cn('text-2xl font-medium tracking-tight', day.pullsCount > 0 ? 'text-pull-watched' : 'text-foreground')}>
              {day.pullsCount} {day.pullsCount === 1 ? 'deep pull' : 'deep pulls'}
            </span>
            <span className="text-xs text-muted-foreground">
              {day.pullsCount > 0 ? `Avg ${formatDuration(avgPullMs)}` : `None reached ${pullMin}m`}
              {day.mutedShare >= 0.4 ? ` · ${formatPercent(day.mutedShare)} muted` : ''}
            </span>
          </div>
          <div className="flex flex-col items-end">
            <span className="font-mono text-lg text-foreground">{formatDuration(day.pullsMs)}</span>
            {day.totalMs > 0 ? <span className="font-mono text-[11px] text-pull-watched">{pullPct}%</span> : null}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <h2 className="m-0 text-xs font-normal text-muted-foreground">Rebounds &amp; sleep edge</h2>
        <div className="flex items-baseline justify-between border-b pb-3.5">
          <div className="flex flex-col gap-1">
            <span className="text-2xl font-medium tracking-tight">{day.returns15} {day.returns15 === 1 ? 'rebound' : 'rebounds'}</span>
            <span className="text-xs text-muted-foreground">
              {day.returns5 > 0 ? `${day.returns5} within 5m` : 'Returned within 15m'}
              {day.closedRebounds > 0 ? ` · ${day.closedRebounds} after close` : ''}
            </span>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            {day.longestGapMs > 0 ? `max gap ${formatDuration(day.longestGapMs)}` : '≤15m'}
          </span>
        </div>
        <div className="flex items-baseline justify-between">
          <div className="flex flex-col gap-1">
            <span className="font-mono text-2xl font-medium tracking-tight">
              {day.lastReelEnd !== undefined ? formatClock(day.lastReelEnd) : '—'}
            </span>
            <span className={cn('text-xs', lastSpillMin > 0 ? 'text-bedtime' : 'text-muted-foreground')}>
              {day.lastReelEnd === undefined
                ? 'No reels recorded'
                : lastSpillMin > 0
                  ? `+${lastSpillMin}m past ${windDownLabel}${driftLabel ? ` (${driftLabel})` : ''}`
                  : driftLabel ?? (windDownMinutes > 0 ? `Before ${windDownLabel}` : 'Wind-down off')}
            </span>
          </div>
          <span className="text-xs text-muted-foreground">last reel</span>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between">
          <h2 className="m-0 text-xs font-normal text-muted-foreground">This week</h2>
          <span className="font-mono text-xs text-muted-foreground">{formatDuration(weekTotal)}</span>
        </div>
        <WeekMiniRibbons days={week} selectedDate={day.date} markers={markers} onSelectDate={onSelectDate} height={88} />
      </div>
    </section>
  );
}
