// DoomGauge Popup — 2-Second Reality Check (460 x 500):
// Reel time vs. longest unbroken Chrome focus, Day Integrity Tape, and quick Doorway Mirror toggle.

import { useMemo, useState } from 'react';

import { DEEP_PULL_MS, formatWindDownLabel, minutesPastWindDown, type MirrorMode } from '../shared/mirror';
import { addDays, localDateKey } from '../shared/time';
import { personalSittingThreshold } from './analysis/baselines';
import { buildRuns } from './analysis/runs';
import { buildDayFocusStretches, isHuntingSitting } from './analysis/sittingState';
import { buildDayWeight, buildWeekWeights, groupRunsByDate } from './analysis/weight';
import { WeekMiniRibbons } from './app/WeekMiniRibbons';
import { sittingPlatformLabel, WeightRibbon } from './app/WeightRibbon';
import { useDayMarkers, useHostAccess, useMirrorConfig, useSettings } from './app/useSettings';
import { copy } from './copy';
import { formatClock, formatDateLong, formatDuration, formatPercent } from './format';
import { cn } from './lib/cn';
import { AnimatedNumber, MotionProvider } from './motion';
import { Notice } from './Notice';
import { useVisits } from './useVisits';

function openApp(): void {
  void chrome.tabs.create({ url: chrome.runtime.getURL('app.html') }).then(() => window.close());
}

const QUICK_MIRROR: readonly { mode: MirrorMode; label: string }[] = [
  { mode: 'off', label: 'Off' },
  { mode: 'doorway', label: 'Pulse' },
  { mode: 'edge', label: 'Edge' },
];

export function PopupApp() {
  const [openedAt] = useState(() => Date.now());
  const today = localDateKey(openedAt);
  const range = useMemo(() => ({ fromDate: addDays(today, -6), toDate: today }), [today]);
  const read = useVisits(range, true);
  const [settings, updateSettings] = useSettings();
  const mirror = useMirrorConfig(updateSettings);
  const hostAccess = useHostAccess(mirror.config.platforms);
  const dayMarkers = useDayMarkers();
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);

  const allRuns = useMemo(
    () => (read.visits ? buildRuns(read.visits, mirror.config.sessionGapMs) : []),
    [read.visits, mirror.config.sessionGapMs],
  );
  const runsByDate = useMemo(() => groupRunsByDate(allRuns), [allRuns]);
  const personalPullMs = useMemo(() => personalSittingThreshold(allRuns), [allRuns]);
  const pullThresholdMs = settings.personalRuler && personalPullMs ? personalPullMs : DEEP_PULL_MS;
  const day = useMemo(
    () => buildDayWeight(runsByDate, today, mirror.config.windDownMinutes, pullThresholdMs),
    [runsByDate, today, mirror.config.windDownMinutes, pullThresholdMs],
  );
  const week = useMemo(
    () => buildWeekWeights(runsByDate, today, mirror.config.windDownMinutes, pullThresholdMs),
    [runsByDate, today, mirror.config.windDownMinutes, pullThresholdMs],
  );
  const focus = useMemo(
    () => buildDayFocusStretches([...(runsByDate.get(addDays(today, -1)) ?? []), ...(runsByDate.get(today) ?? [])], read.uptime ?? [], today),
    [runsByDate, read.uptime, today],
  );

  const selected = day.sittings.find((s) => s.run.id === selectedId) ?? day.longestPull ?? day.sittings[day.sittings.length - 1];
  const huntingCount = day.sittings.filter((s) => isHuntingSitting(s)).length;
  const windDownLabel = formatWindDownLabel(mirror.config.windDownMinutes);
  const spillMin = day.lastReelEnd !== undefined ? minutesPastWindDown(today, day.lastReelEnd, mirror.config.windDownMinutes) : 0;
  const savingIssues = read.savingIssues;

  const summary = day.totalMs === 0
    ? copy.noPlayback
    : day.pullsCount > 0
      ? `${day.pullsCount} ${day.pullsCount === 1 ? 'long sitting' : 'long sittings'} (${formatPercent(day.pullShare)} of today)`
      : huntingCount > 0
        ? `${huntingCount} rapid-skip ${huntingCount === 1 ? 'sitting' : 'sittings'} · ${formatPercent(day.fastSkipShare)} skipped (<3s)`
        : `${day.breaksCount} short ${day.breaksCount === 1 ? 'break' : 'breaks'} · ${formatPercent(day.fastSkipShare)} skipped (<3s)`;

  return (
    <MotionProvider>
      <main className="flex h-[500px] w-[460px] flex-col gap-3 overflow-hidden bg-background px-5 py-4 text-foreground">
        <header className="flex shrink-0 items-baseline justify-between text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{copy.today}</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => updateSettings({ quietMode: !settings.quietMode })}
              aria-pressed={settings.quietMode}
              title="Low-contrast view"
              className={cn(
                'cursor-pointer border-b pb-0.5 transition-colors hover:text-foreground motion-reduce:transition-none',
                settings.quietMode ? 'border-foreground font-medium text-foreground' : 'border-transparent',
              )}
            >
              Quiet mode
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ ribbonMode: settings.ribbonMode === 'weight' ? 'clock' : 'weight' })}
              aria-pressed={settings.ribbonMode === 'clock'}
              className="cursor-pointer border-b border-transparent transition-colors hover:border-foreground hover:text-foreground motion-reduce:transition-none"
            >
              {settings.ribbonMode === 'weight' ? copy.ribbonModes.clock : copy.ribbonModes.weight}
            </button>
            <span className="font-mono">{formatDateLong(today)} · {formatClock(read.readAt ?? openedAt)}</span>
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
        {!hostAccess.granted ? (
          <div className="flex items-center justify-between gap-2 rounded-md border bg-accent/50 px-3 py-2 text-xs">
            <span className="text-muted-foreground">Allow site access on YouTube, Instagram, Facebook &amp; TikTok to record reels.</span>
            <button type="button" onClick={hostAccess.request} className="shrink-0 cursor-pointer rounded bg-foreground px-2.5 py-1 font-medium text-background">
              Allow
            </button>
          </div>
        ) : null}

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
            <section className="flex items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <div className="font-sans text-[38px] font-semibold leading-none tracking-[-0.03em] tabular-nums">
                  <AnimatedNumber value={day.totalMs} format={formatDuration} />
                </div>
                <p className="m-0 text-xs text-muted-foreground">{summary}</p>
              </div>
              {focus.longestMs > 0 ? (
                <div className="flex flex-col items-end gap-0.5">
                  <span className="text-[11px] text-muted-foreground">Longest focus</span>
                  <span className="text-lg font-medium tabular-nums text-foreground">{formatDuration(focus.longestMs)}</span>
                </div>
              ) : null}
            </section>

            <section className="overflow-hidden rounded-[10px] border bg-card/35">
              <div className="p-2.5">
                <WeightRibbon
                  day={day}
                  selectedId={selected?.run.id}
                  onSelect={setSelectedId}
                  height={46}
                  compact
                  mode={settings.ribbonMode}
                  focusStretches={focus.stretches}
                />
              </div>
              {selected ? (
                <div className="flex items-baseline justify-between border-t bg-accent/25 px-3 py-1.5 text-[11px] text-muted-foreground">
                  <span className="font-mono text-foreground">{formatClock(selected.run.start)}–{formatClock(selected.run.end)} {sittingPlatformLabel(selected)}</span>
                  <span className="tabular-nums">{selected.watchedCount} watched · {selected.fastSkips} skipped</span>
                </div>
              ) : null}
            </section>

            <section className="flex items-center justify-between gap-3 border-b pb-2.5 text-xs">
              <span className="text-muted-foreground">
                Returns ≤15m: <strong className="tabular-nums text-foreground">{day.returns15}</strong>
              </span>
              <span className={cn('font-mono', spillMin > 0 ? 'text-bedtime' : 'text-muted-foreground')}>
                {day.lastReelEnd !== undefined ? `Last ${formatClock(day.lastReelEnd)}` : 'No reels'}
                {spillMin > 0 ? ` (+${spillMin}m past ${windDownLabel})` : ''}
              </span>
            </section>

            <section className="flex items-center justify-between gap-3 text-xs">
              <span className="text-muted-foreground">On-page cue</span>
              <div className="inline-flex items-center gap-0.5 rounded-md border bg-accent/65 p-0.5 text-xs">
                {QUICK_MIRROR.map((opt) => (
                  <button
                    key={opt.mode}
                    type="button"
                    onClick={() => mirror.update({ mode: opt.mode })}
                    aria-pressed={mirror.config.mode === opt.mode}
                    className={cn(
                      'h-6 cursor-pointer rounded-[4px] px-2 transition-colors motion-reduce:transition-none',
                      mirror.config.mode === opt.mode ? 'bg-background font-medium text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </section>

            <WeekMiniRibbons days={week} selectedDate={today} markers={dayMarkers.markers} height={34} />
          </>
        ) : null}

        {savingIssues > 0 ? <Notice kind="saving" detail={copy.savingIssues(savingIssues)} /> : null}
        {read.status === 'stale' ? <Notice kind="error" detail={read.error} onRetry={read.retry} /> : null}
        </div>

        <button
          type="button"
          onClick={openApp}
          className="mt-auto flex h-9 w-full shrink-0 cursor-pointer items-center justify-between border-t pt-2 text-xs font-medium text-foreground transition-opacity hover:opacity-80 motion-reduce:transition-none"
        >
          <span>{copy.openApp}</span>
          <span className="font-mono text-muted-foreground">→</span>
        </button>
      </main>
    </MotionProvider>
  );
}
