// Three borderless columns below the Weight Ribbon: Breaks vs. pulls, Stutters/gaps/sleep, and This week.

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
  const driftLabel = circadian?.driftMin !== undefined
    ? `${circadian.driftMin >= 0 ? '+' : ''}${circadian.driftMin}m vs 14d median`
    : undefined;

  return (
    <section className="grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-12">
      <div className="flex flex-col gap-5">
        <h2 className="m-0 text-xs font-normal text-muted-foreground">Breaks vs. pulls</h2>
        <div className="flex items-baseline justify-between border-b pb-4">
          <div className="flex flex-col gap-1">
            <span className="text-2xl font-medium tracking-tight">{day.breaksCount} {day.breaksCount === 1 ? 'break' : 'breaks'}</span>
            <span className="text-xs text-muted-foreground">Under {pullMin}m{day.longestBlur >= 5 ? ` · longest blur ×${day.longestBlur}` : ''}</span>
          </div>
          <span className="font-mono text-lg text-muted-foreground">{formatDuration(day.breaksMs)}</span>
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
          <span className="font-mono text-lg text-foreground">{formatDuration(day.pullsMs)}</span>
        </div>
      </div>

      <div className="flex flex-col gap-5">
        <h2 className="m-0 text-xs font-normal text-muted-foreground">Stutters, gaps &amp; sleep</h2>
        <div className="flex items-baseline justify-between border-b pb-4">
          <div className="flex flex-col gap-1">
            <span className="text-2xl font-medium tracking-tight">{day.returns15} {day.returns15 === 1 ? 'rebound' : 'rebounds'}</span>
            <span className="text-xs text-muted-foreground">
              {day.returns5 > 0 ? `${day.returns5} within 5m` : 'Within 15m of closing'}
              {day.closedRebounds > 0 ? ` · ${day.closedRebounds} tab-kill` : ''}
              {day.longestGapMs > 0 ? ` · max gap ${formatDuration(day.longestGapMs)}` : ''}
            </span>
          </div>
          <span className="font-mono text-sm text-muted-foreground">≤15m</span>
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
