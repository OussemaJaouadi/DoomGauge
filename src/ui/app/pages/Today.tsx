// Today view — The Weight Canvas: giant honest figure + 1-line summary, full-width proportional
// Weight Ribbon, illuminated selected sitting line, and 3 borderless columns below.

import { useEffect, useState } from 'react';

import { minutesPastWindDown, type DayWeight } from '../../analysis/weight';
import { formatClock, formatDuration, formatMinutes, formatPercent } from '../../format';
import { cn } from '../../lib/cn';
import { AnimatedNumber } from '../../motion';
import { sittingPlatformLabel, WeekMiniRibbons, WeightRibbon } from '../WeightRibbon';

interface TodayPageProps {
  day: DayWeight;
  week: DayWeight[];
  windDownMinutes: number;
  onSelectDate: (date: string) => void;
  onOpenSittings: () => void;
}

function summaryLine(day: DayWeight): string {
  if (day.totalMs === 0) {
    return 'No reel playback recorded.';
  }
  if (day.pullsCount > 0) {
    const noun = day.pullsCount === 1 ? 'One deep pull' : `${day.pullsCount} pulls`;
    return `${noun} took ${formatPercent(day.pullShare)} of the day.`;
  }
  const noun = day.breaksCount === 1 ? 'One short break' : `${day.breaksCount} short breaks`;
  return `${noun}, no deep pulls over 15 min.`;
}

export function TodayPage({ day, week, windDownMinutes, onSelectDate, onOpenSittings }: TodayPageProps) {
  const defaultId = day.longestPull?.run.id ?? day.sittings[day.sittings.length - 1]?.run.id;
  const [selectedId, setSelectedId] = useState<string | undefined>(defaultId);

  useEffect(() => {
    setSelectedId(day.longestPull?.run.id ?? day.sittings[day.sittings.length - 1]?.run.id);
  }, [day.date, day.longestPull?.run.id, day.sittings]);

  const selected = day.sittings.find((sitting) => sitting.run.id === selectedId) ?? day.sittings[day.sittings.length - 1];
  const windDownLabel = formatMinutes(windDownMinutes);
  const weekTotal = week.reduce((sum, entry) => sum + entry.totalMs, 0);
  const lastSpillMin = day.lastReelEnd !== undefined ? minutesPastWindDown(day.date, day.lastReelEnd, windDownMinutes) : 0;
  const selectedSpillMin = selected && selected.pastWindDown ? minutesPastWindDown(day.date, selected.run.end, windDownMinutes) : 0;
  const avgPullMs = day.pullsCount > 0 ? Math.round(day.pullsMs / day.pullsCount) : 0;

  return (
    <div className="flex flex-col gap-9">
      <section className="flex flex-col gap-5">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <h1 className="m-0 font-mono text-[64px] font-semibold leading-none tracking-tight sm:text-[76px]">
              <AnimatedNumber value={day.totalMs} format={formatDuration} />
            </h1>
            <p className="m-0 text-base text-muted-foreground">{summaryLine(day)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-hidden="true">
            <span className="inline-flex items-center gap-1.5"><span className="inline-block h-[2px] w-3 bg-watched" />Watched</span>
            <span className="inline-flex items-center gap-1.5"><span className="inline-block h-[2px] w-3 bg-skipped" />Skipped &lt;10s</span>
            <span className="inline-flex items-center gap-1.5"><span className="inline-block h-[2px] w-3 bg-pull-watched" />Deep pull</span>
            <span className="inline-flex items-center gap-1.5"><span className="inline-block h-[2px] w-3 bg-bedtime" />Past {windDownLabel}</span>
          </div>
        </div>

        <WeightRibbon day={day} selectedId={selected?.run.id} onSelect={setSelectedId} height={132} />

        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-y py-3.5 text-sm">
          {selected ? (
            <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 font-mono text-xs sm:text-sm">
              <span className="font-medium text-foreground">{formatClock(selected.run.start)} to {formatClock(selected.run.end)}</span>
              <span className="font-sans text-foreground">{sittingPlatformLabel(selected)}</span>
              <span className="text-foreground">{formatDuration(selected.run.activeMs)} total</span>
              <span className="text-muted-foreground">{selected.watchedCount} watched</span>
              <span className="text-muted-foreground">{selected.skippedCount} skipped under 10s</span>
              {selectedSpillMin > 0 ? <span className="text-bedtime">{selectedSpillMin}m past {windDownLabel}</span> : null}
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">Select a sitting above to inspect its breakdown.</span>
          )}
          <button
            type="button"
            onClick={onOpenSittings}
            className="cursor-pointer text-xs text-muted-foreground transition-colors hover:text-foreground motion-reduce:transition-none"
          >
            All sittings →
          </button>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-12">
        <div className="flex flex-col gap-5">
          <h2 className="m-0 text-xs font-normal text-muted-foreground">Breaks vs. pulls</h2>
          <div className="flex items-baseline justify-between border-b pb-4">
            <div className="flex flex-col gap-1">
              <span className="text-2xl font-medium tracking-tight">{day.breaksCount} {day.breaksCount === 1 ? 'break' : 'breaks'}</span>
              <span className="text-xs text-muted-foreground">Short sittings under 15m</span>
            </div>
            <span className="font-mono text-lg text-muted-foreground">{formatDuration(day.breaksMs)}</span>
          </div>
          <div className="flex items-baseline justify-between">
            <div className="flex flex-col gap-1">
              <span className={cn('text-2xl font-medium tracking-tight', day.pullsCount > 0 ? 'text-pull-watched' : 'text-foreground')}>
                {day.pullsCount} {day.pullsCount === 1 ? 'deep pull' : 'deep pulls'}
              </span>
              <span className="text-xs text-muted-foreground">
                {day.pullsCount > 0 ? `Average deep pull ${formatDuration(avgPullMs)}` : 'No sittings reached 15m'}
              </span>
            </div>
            <span className="font-mono text-lg text-foreground">{formatDuration(day.pullsMs)}</span>
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <h2 className="m-0 text-xs font-normal text-muted-foreground">Bounce-backs &amp; sleep</h2>
          <div className="flex items-baseline justify-between border-b pb-4">
            <div className="flex flex-col gap-1">
              <span className="text-2xl font-medium tracking-tight">{day.returns15} {day.returns15 === 1 ? 'return' : 'returns'}</span>
              <span className="text-xs text-muted-foreground">Within 15m of closing a sitting</span>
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
                    ? `${lastSpillMin}m past ${windDownLabel} wind-down`
                    : `Before ${windDownLabel} wind-down`}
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
          <WeekMiniRibbons days={week} selectedDate={day.date} onSelectDate={onSelectDate} height={88} />
        </div>
      </section>
    </div>
  );
}
