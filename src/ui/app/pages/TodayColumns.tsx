// Three quiet instrument cards below the Weight Ribbon:
// 1. Breaks vs. pulls split, 2. Focus & sleep edge, 3. Last 7 days stacked mini-ribbons.

import { formatWindDownLabel, minutesPastWindDown, type DayMarkers } from '../../../shared/mirror';
import type { CircadianAnchor } from '../../analysis/baselines';
import { median } from '../../analysis/classify';
import type { DayFocusSummary } from '../../analysis/sittingState';
import type { DayWeight } from '../../analysis/weight';
import { formatClock, formatDuration } from '../../format';
import { cn } from '../../lib/cn';
import { WeekMiniRibbons } from '../WeekMiniRibbons';

interface TodayColumnsProps {
  day: DayWeight;
  week: DayWeight[];
  windDownMinutes: number;
  pullThresholdMs: number;
  circadian?: CircadianAnchor;
  focusSummary?: DayFocusSummary;
  markers: DayMarkers;
  onSelectDate: (date: string) => void;
}

function MiniIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-muted-foreground">
      <path d={d} />
    </svg>
  );
}

export function TodayColumns({ day, week, windDownMinutes, pullThresholdMs, circadian, focusSummary, markers, onSelectDate }: TodayColumnsProps) {
  const windDownLabel = formatWindDownLabel(windDownMinutes);
  const weekTotal = week.reduce((sum, entry) => sum + entry.totalMs, 0);
  const weekMed = median(week.map((d) => d.totalMs).filter((ms) => ms > 0));
  const lastSpillMin = day.lastReelEnd !== undefined ? minutesPastWindDown(day.date, day.lastReelEnd, windDownMinutes) : 0;
  const pullMin = Math.round(pullThresholdMs / 60_000);
  const pullPct = day.totalMs > 0 ? Math.round((day.pullsMs / day.totalMs) * 100) : 0;
  const breakPct = day.totalMs > 0 ? 100 - pullPct : 0;

  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {/* 1. Time split */}
      <div className="flex flex-col overflow-hidden rounded-[12px] border bg-background">
        <div className="flex items-center justify-between border-b bg-accent/25 px-4 py-2.5">
          <h2 className="m-0 inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
            <MiniIcon d="M2 5h12M2 11h7" />
            <span>Time split</span>
          </h2>
          <span className="text-xs tabular-nums text-muted-foreground">≥{pullMin}m</span>
        </div>

        <div className="flex flex-1 flex-col justify-between gap-4 p-4">
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-accent" aria-hidden="true">
            {breakPct > 0 ? <span className="h-full bg-watched" style={{ width: `${breakPct}%` }} /> : null}
            {pullPct > 0 ? <span className="h-full bg-pull-watched" style={{ width: `${pullPct}%` }} /> : null}
          </div>

          <div className="flex flex-col divide-y">
            <div className="flex items-baseline justify-between py-2 first:pt-0">
              <span className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
                <span className="h-2 w-2 rounded-full bg-watched" aria-hidden="true" />
                <span>{day.breaksCount} {day.breaksCount === 1 ? 'short break' : 'short breaks'}</span>
              </span>
              <span className="text-sm font-medium tabular-nums text-foreground">
                {formatDuration(day.breaksMs)}
                {day.totalMs > 0 ? <span className="ml-2 text-xs font-normal text-muted-foreground">{breakPct}%</span> : null}
              </span>
            </div>
            <div className="flex items-baseline justify-between py-2 last:pb-0">
              <span className={cn('inline-flex items-center gap-2 text-sm font-medium', day.pullsCount > 0 ? 'text-pull-watched' : 'text-muted-foreground')}>
                <span className="h-2 w-2 rounded-full bg-pull-watched" aria-hidden="true" />
                <span>{day.pullsCount} {day.pullsCount === 1 ? 'long sitting' : 'long sittings'}</span>
              </span>
              <span className="text-sm font-medium tabular-nums text-foreground">
                {formatDuration(day.pullsMs)}
                {day.totalMs > 0 ? <span className="ml-2 text-xs font-normal text-pull-watched">{pullPct}%</span> : null}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Focus & sleep */}
      <div className="flex flex-col overflow-hidden rounded-[12px] border bg-background">
        <div className="flex items-center justify-between border-b bg-accent/25 px-4 py-2.5">
          <h2 className="m-0 inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
            <MiniIcon d="M12.8 9.8A5.4 5.4 0 0 1 6.2 3.2a5.4 5.4 0 1 0 6.6 6.6Z" />
            <span>Focus &amp; sleep</span>
          </h2>
          {windDownMinutes > 0 ? <span className="font-mono text-xs text-muted-foreground">{windDownLabel}</span> : null}
        </div>

        <div className="flex flex-1 flex-col justify-center divide-y p-4">
          <div className="flex items-baseline justify-between py-2 first:pt-0">
            <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
              <MiniIcon d="M8 2.5v11M3.5 8h9" />
              <span>Longest focus</span>
            </span>
            <span className="text-sm font-medium tabular-nums text-foreground">
              {focusSummary && focusSummary.longestMs > 0 ? formatDuration(focusSummary.longestMs) : '—'}
            </span>
          </div>

          <div className="flex items-baseline justify-between py-2">
            <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
              <MiniIcon d="M11 4.5A4.5 4.5 0 1 0 12.2 9M11 2v2.8H8.2" />
              <span>Returns ≤15m</span>
            </span>
            <span className="text-sm font-medium tabular-nums text-foreground">
              {day.returns15 === 0 ? '0' : `${day.returns15} ${day.returns15 === 1 ? 'return' : 'returns'}`}
            </span>
          </div>

          <div className="flex items-baseline justify-between py-2 last:pb-0">
            <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
              <MiniIcon d="M8 4v4l2.5 1.5M14 8A6 6 0 1 1 2 8a6 6 0 0 1 12 0Z" />
              <span>Last reel</span>
            </span>
            <span className="inline-flex items-baseline gap-2 text-sm font-medium tabular-nums text-foreground">
              <span className="font-mono">{day.lastReelEnd !== undefined ? formatClock(day.lastReelEnd) : '—'}</span>
              {lastSpillMin > 0 ? (
                <span className="text-xs font-normal text-bedtime">+{lastSpillMin}m past {windDownLabel}</span>
              ) : circadian?.driftMin !== undefined && day.lastReelEnd !== undefined ? (
                <span className="text-xs font-normal text-muted-foreground">
                  {circadian.driftMin >= 0 ? '+' : ''}{circadian.driftMin}m vs usual
                </span>
              ) : null}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Last 7 days */}
      <div className="flex flex-col overflow-hidden rounded-[12px] border bg-background">
        <div className="flex items-baseline justify-between gap-2 border-b bg-accent/25 px-4 py-2.5">
          <h2 className="m-0 inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
            <MiniIcon d="M3 13V8M8 13V4M13 13V6" />
            <span>This week</span>
          </h2>
          <span className="text-xs tabular-nums text-muted-foreground">
            {formatDuration(weekTotal)}{weekMed ? ` · typical ${Math.round(weekMed / 60_000)}m/day` : ''}
          </span>
        </div>
        <div className="flex flex-1 items-end p-4">
          <WeekMiniRibbons days={week} selectedDate={day.date} markers={markers} onSelectDate={onSelectDate} height={74} />
        </div>
      </div>
    </section>
  );
}
