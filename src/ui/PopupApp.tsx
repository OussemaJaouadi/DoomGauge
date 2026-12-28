// DoomGauge Popup — The Weight Canvas pocket mirror (460 x 500).
// One calm glance: active time, 1-line summary, one Weight Ribbon, balanced 2x2 borderless readings,
// 7-day mini stack, and Open app. Zero broken 5-of-6 grids, zero duplicate strips.

import { useMemo, useState } from 'react';

import { addDays, localDateKey } from '../shared/time';
import { buildRuns } from './analysis/runs';
import { buildDayWeight, buildWeekWeights, minutesPastWindDown } from './analysis/weight';
import { sittingPlatformLabel, WeekMiniRibbons, WeightRibbon } from './app/WeightRibbon';
import { useSettings } from './app/useSettings';
import { copy } from './copy';
import { formatClock, formatDateLong, formatDuration, formatMinutes, formatPercent } from './format';
import { cn } from './lib/cn';
import { AnimatedNumber, MotionProvider } from './motion';
import { Notice } from './Notice';
import { useActivity } from './useActivity';
import { useVisits } from './useVisits';

function openApp(): void {
  void chrome.tabs.create({ url: chrome.runtime.getURL('app.html') }).then(() => window.close());
}

export function PopupApp() {
  const now = Date.now();
  const today = localDateKey(now);
  const range = useMemo(() => ({ fromDate: addDays(today, -6), toDate: today }), [today]);
  const read = useVisits(range, true);
  const activity = useActivity({ fromDate: today, toDate: today });
  const [settings] = useSettings();
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);

  const allRuns = useMemo(
    () => (read.visits ? buildRuns(read.visits, settings.sessionGapMs) : []),
    [read.visits, settings.sessionGapMs],
  );
  const day = useMemo(
    () => buildDayWeight(allRuns, today, settings.windDownMinutes),
    [allRuns, today, settings.windDownMinutes],
  );
  const week = useMemo(
    () => buildWeekWeights(allRuns, today, settings.windDownMinutes),
    [allRuns, today, settings.windDownMinutes],
  );

  const selected = day.sittings.find((sitting) => sitting.run.id === selectedId) ?? day.longestPull ?? day.sittings[day.sittings.length - 1];
  const windDownLabel = formatMinutes(settings.windDownMinutes);
  const spillMin = day.lastReelEnd !== undefined ? minutesPastWindDown(today, day.lastReelEnd, settings.windDownMinutes) : 0;
  const savingIssues = activity.data?.savingIssues ?? 0;

  const summary = day.totalMs === 0
    ? 'No reels recorded today.'
    : day.pullsCount > 0
      ? `${day.pullsCount} ${day.pullsCount === 1 ? 'deep pull' : 'pulls'} took ${formatPercent(day.pullShare)} · ${formatPercent(day.skipShare)} skipped <10s`
      : `${day.breaksCount} short ${day.breaksCount === 1 ? 'break' : 'breaks'} · ${formatPercent(day.skipShare)} skipped <10s`;

  return (
    <MotionProvider>
      <main className="flex h-[500px] w-[460px] flex-col gap-4 overflow-hidden bg-background px-5 py-4 text-foreground">
        <header className="flex items-baseline justify-between text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{copy.today}</span>
          <span className="font-mono">{formatDateLong(today)} · {formatClock(read.readAt ?? now)}</span>
        </header>

        {read.status === 'loading' ? (
          <div className="flex flex-1 flex-col gap-4" role="status">
            <span className="sr-only">{copy.loading}</span>
            <div className="h-12 w-36 bg-accent/60" />
            <div className="h-14 w-full bg-accent/50" />
          </div>
        ) : null}

        {read.status === 'error' ? <Notice kind="error" detail={read.error} onRetry={read.retry} /> : null}

        {read.visits ? (
          <>
            <section className="flex flex-col gap-1">
              <div className="font-mono text-[42px] font-semibold leading-none tracking-tight">
                <AnimatedNumber value={day.totalMs} format={formatDuration} />
              </div>
              <p className="m-0 text-xs text-muted-foreground">{summary}</p>
            </section>

            <section className="flex flex-col gap-2">
              <WeightRibbon day={day} selectedId={selected?.run.id} onSelect={setSelectedId} height={52} compact />
              {selected ? (
                <div className="flex items-baseline justify-between border-y py-1.5 font-mono text-[11px] text-muted-foreground">
                  <span className="text-foreground">{formatClock(selected.run.start)}–{formatClock(selected.run.end)} {sittingPlatformLabel(selected)}</span>
                  <span>{selected.watchedCount} watched / {selected.skippedCount} skipped</span>
                </div>
              ) : null}
            </section>

            <section className="grid grid-cols-2 gap-x-6 gap-y-3 border-b pb-3 text-xs">
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Breaks vs. pulls</span>
                <span className="font-mono text-sm font-medium">
                  {day.breaksCount}b ({formatDuration(day.breaksMs)}) · <span className={cn(day.pullsCount > 0 && 'text-pull-watched')}>{day.pullsCount}p ({formatDuration(day.pullsMs)})</span>
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Longest pull</span>
                <span className={cn('font-mono text-sm font-medium', day.longestPull && 'text-pull-watched')}>
                  {day.longestPull ? `${formatDuration(day.longestPull.run.activeMs)} at ${formatClock(day.longestPull.run.start)}` : 'None ≥15m'}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Watched vs. skipped</span>
                <span className="font-mono text-sm font-medium">
                  {day.watchedCount} watched · {day.skippedCount} &lt;10s
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Bounce &amp; sleep</span>
                <span className="font-mono text-sm font-medium">
                  {day.returns15} ≤15m · <span className={cn(spillMin > 0 && 'text-bedtime')}>{day.lastReelEnd !== undefined ? formatClock(day.lastReelEnd) : '—'}</span>
                </span>
                {spillMin > 0 ? <span className="text-[11px] text-bedtime">+{spillMin}m past {windDownLabel}</span> : null}
              </div>
            </section>

            <WeekMiniRibbons days={week} selectedDate={today} height={38} />
          </>
        ) : null}

        {savingIssues > 0 ? <Notice kind="saving" detail={copy.savingIssues(savingIssues)} /> : null}
        {read.status === 'stale' ? <Notice kind="error" detail={read.error} onRetry={read.retry} /> : null}

        <button
          type="button"
          onClick={openApp}
          className="mt-auto flex h-9 w-full cursor-pointer items-center justify-between border-t pt-2 text-xs font-medium text-foreground transition-opacity hover:opacity-80 motion-reduce:transition-none"
        >
          <span>{copy.openApp}</span>
          <span className="font-mono text-muted-foreground">→</span>
        </button>
      </main>
    </MotionProvider>
  );
}
