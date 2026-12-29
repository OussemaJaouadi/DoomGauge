// DoomGauge Popup — The Weight Canvas v3 pocket mirror (460 x 500).
// Explicit words (no cryptic b/p abbreviations), Quiet low-contrast toggle, honest reel-time phrasing.

import { useEffect, useMemo, useState } from 'react';

import { DEEP_PULL_MS, formatWindDownLabel } from '../shared/mirror';
import { addDays, localDateKey } from '../shared/time';
import { buildRuns } from './analysis/runs';
import { buildDayWeight, buildWeekWeights, groupRunsByDate, minutesPastWindDown } from './analysis/weight';
import { sittingPlatformLabel, WeekMiniRibbons, WeightRibbon } from './app/WeightRibbon';
import { useDayMarkers, useMirrorConfig, useSettings } from './app/useSettings';
import { copy } from './copy';
import { formatClock, formatDateLong, formatDuration, formatPercent } from './format';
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
  const [settings, updateSettings] = useSettings();
  const mirror = useMirrorConfig(updateSettings);
  const dayMarkers = useDayMarkers();
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (settings.quietMode) document.documentElement.setAttribute('data-quiet', 'true');
    else document.documentElement.removeAttribute('data-quiet');
  }, [settings.quietMode]);

  const allRuns = useMemo(
    () => (read.visits ? buildRuns(read.visits, mirror.config.sessionGapMs) : []),
    [read.visits, mirror.config.sessionGapMs],
  );
  const runsByDate = useMemo(() => groupRunsByDate(allRuns), [allRuns]);
  const day = useMemo(
    () => buildDayWeight(runsByDate, today, mirror.config.windDownMinutes, DEEP_PULL_MS),
    [runsByDate, today, mirror.config.windDownMinutes],
  );
  const week = useMemo(
    () => buildWeekWeights(runsByDate, today, mirror.config.windDownMinutes, DEEP_PULL_MS),
    [runsByDate, today, mirror.config.windDownMinutes],
  );

  const selected = day.sittings.find((s) => s.run.id === selectedId) ?? day.longestPull ?? day.sittings[day.sittings.length - 1];
  const windDownLabel = formatWindDownLabel(mirror.config.windDownMinutes);
  const spillMin = day.lastReelEnd !== undefined ? minutesPastWindDown(today, day.lastReelEnd, mirror.config.windDownMinutes) : 0;
  const savingIssues = activity.data?.savingIssues ?? 0;

  const summary = day.totalMs === 0
    ? copy.noPlayback
    : day.pullsCount > 0
      ? `${day.pullsCount} ${day.pullsCount === 1 ? 'deep pull' : 'pulls'} took ${formatPercent(day.pullShare)} of today’s reel time · ${formatPercent(day.fastSkipShare)} <3s`
      : day.returns15 >= 3
        ? `${day.breaksCount} breaks · ${day.returns15} rebounds within 15m`
        : `${day.breaksCount} short ${day.breaksCount === 1 ? 'break' : 'breaks'} · ${formatPercent(day.fastSkipShare)} <3s`;

  return (
    <MotionProvider>
      <main className="flex h-[500px] w-[460px] flex-col gap-3.5 overflow-hidden bg-background px-5 py-4 text-foreground">
        <header className="flex items-baseline justify-between text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{copy.today}</span>
          <div className="flex items-center gap-3 font-mono">
            <button
              type="button"
              onClick={() => updateSettings({ quietMode: !settings.quietMode })}
              aria-pressed={settings.quietMode}
              className={cn(
                'cursor-pointer border-b pb-0.5 hover:text-foreground',
                settings.quietMode ? 'border-foreground font-medium text-foreground' : 'border-transparent',
              )}
            >
              Quiet
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ ribbonMode: settings.ribbonMode === 'weight' ? 'clock' : 'weight' })}
              aria-pressed={settings.ribbonMode === 'clock'}
              className="cursor-pointer border-b border-transparent hover:border-foreground hover:text-foreground"
            >
              {settings.ribbonMode === 'weight' ? '24h' : 'Weight'}
            </button>
            <span>{formatDateLong(today)} · {formatClock(read.readAt ?? now)}</span>
          </div>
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
              <WeightRibbon day={day} selectedId={selected?.run.id} onSelect={setSelectedId} height={50} compact mode={settings.ribbonMode} />
              {selected ? (
                <div className="flex items-baseline justify-between border-y py-1.5 font-mono text-[11px] text-muted-foreground">
                  <span className="text-foreground">{formatClock(selected.run.start)}–{formatClock(selected.run.end)} {sittingPlatformLabel(selected)}</span>
                  <span>{selected.watchedCount} settled · {selected.fastSkips} &lt;3s</span>
                </div>
              ) : null}
            </section>

            <section className="grid grid-cols-2 gap-x-6 gap-y-3 border-b pb-3 text-xs">
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Breaks vs. pulls</span>
                <span className="font-mono text-sm font-medium">
                  {day.breaksCount} {day.breaksCount === 1 ? 'break' : 'breaks'} · <span className={cn(day.pullsCount > 0 && 'text-pull-watched')}>{day.pullsCount} {day.pullsCount === 1 ? 'pull' : 'pulls'}</span>
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Settled vs. &lt;3s skips</span>
                <span className="font-mono text-sm font-medium">
                  {day.watchedCount} settled · {day.fastSkips} &lt;3s{day.longestBlur >= 5 ? ` (${day.longestBlur} in a row)` : ''}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Rebounds (≤15m)</span>
                <span className="font-mono text-sm font-medium">
                  {day.returns15 === 0 ? 'None' : `${day.returns15}${day.returns5 > 0 ? ` (${day.returns5} ≤5m)` : ''}`}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">Last reel</span>
                <span className={cn('font-mono text-sm font-medium', spillMin > 0 && 'text-bedtime')}>
                  {day.lastReelEnd !== undefined ? formatClock(day.lastReelEnd) : '—'}
                  {spillMin > 0 ? ` (+${spillMin}m past ${windDownLabel})` : ''}
                </span>
              </div>
            </section>

            <WeekMiniRibbons days={week} selectedDate={today} markers={dayMarkers.markers} height={38} />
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
