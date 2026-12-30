// DoomGauge App — The Weight Canvas v3. One whisper-quiet top bar, 4 calm views, Quiet/Headache
// lens (Q), keyboard navigation, single-source config, Day Markers, and live refresh on Today.

import { useCallback, useEffect, useMemo, useState } from 'react';

import { deleteVisits } from '#activity';
import { DEEP_PULL_MS } from '../shared/mirror';
import { addDays, localDateKey } from '../shared/time';
import { buildWeekdayBaseline, personalCircadianAnchor, personalSittingThreshold } from './analysis/baselines';
import { buildSurvivalCurve } from './analysis/patterns';
import { buildRuns } from './analysis/runs';
import { buildDayFocusStretches } from './analysis/sittingState';
import { buildDayWeight, buildWeekWeights, groupRunsByDate } from './analysis/weight';
import { copy } from './copy';
import { formatDayShort } from './format';
import { cn } from './lib/cn';
import { MotionProvider } from './motion';
import { Notice } from './Notice';
import { useTheme } from './ThemeSwitch';
import { useVisits } from './useVisits';
import { SettingsPage } from './app/pages/Settings';
import { SittingsPage } from './app/pages/Sittings';
import { TodayPage } from './app/pages/Today';
import { TrendsPage } from './app/pages/Trends';
import { buildHash, navigate, PAGES, useRoute, type Page } from './app/router';
import { useAppKeyboard } from './app/useKeyboard';
import { useDayMarkers, useHostAccess, useMirrorConfig, useSettings, useStoreStats } from './app/useSettings';

const NAV_ITEMS: Record<Page, { label: string; icon: string }> = {
  today: { label: 'Today', icon: 'M8 4v4l2.5 1.5M14 8A6 6 0 1 1 2 8a6 6 0 0 1 12 0Z' },
  sittings: { label: 'Sittings', icon: 'M2.5 4.5h11M2.5 8h11M2.5 11.5h7' },
  trends: { label: 'Patterns', icon: 'M2.5 12l3-4 3 2.5 5-6.5' },
  settings: { label: 'Settings', icon: 'M3 5h10M3 11h10M6 3.5v3M10 9.5v3' },
};

export function App() {
  const [settings, updateSettings] = useSettings();
  const mirror = useMirrorConfig(updateSettings);
  const dayMarkers = useDayMarkers();
  const storeStats = useStoreStats();
  const [theme, setTheme] = useTheme();
  const [selectedSittingId, setSelectedSittingId] = useState<string | undefined>(undefined);
  const [showShortcuts, setShowShortcuts] = useState(false);

  const route = useRoute(settings.openOn);
  const [today] = useState(() => localDateKey(Date.now()));
  const anchorDate = route.date && route.date <= today ? route.date : today;
  const fetchRange = useMemo(() => ({ fromDate: addDays(anchorDate, -89), toDate: anchorDate }), [anchorDate]);

  const read = useVisits(fetchRange, anchorDate === today);
  const hostAccess = useHostAccess(mirror.config.platforms);
  const savingIssues = read.savingIssues;

  const allRuns = useMemo(() => (read.visits ? buildRuns(read.visits, mirror.config.sessionGapMs) : []), [read.visits, mirror.config.sessionGapMs]);
  const runsByDate = useMemo(() => groupRunsByDate(allRuns), [allRuns]);
  const personalPullMs = useMemo(() => personalSittingThreshold(allRuns), [allRuns]);
  const pullThresholdMs = settings.personalRuler && personalPullMs ? personalPullMs : DEEP_PULL_MS;

  const dayWeight = useMemo(() => buildDayWeight(runsByDate, anchorDate, mirror.config.windDownMinutes, pullThresholdMs), [runsByDate, anchorDate, mirror.config.windDownMinutes, pullThresholdMs]);
  const weekWeights = useMemo(() => buildWeekWeights(runsByDate, anchorDate, mirror.config.windDownMinutes, pullThresholdMs), [runsByDate, anchorDate, mirror.config.windDownMinutes, pullThresholdMs]);
  const baseline = useMemo(() => buildWeekdayBaseline(runsByDate, anchorDate), [runsByDate, anchorDate]);
  const circadian = useMemo(() => personalCircadianAnchor(runsByDate, anchorDate, dayWeight.lastReelEnd), [runsByDate, anchorDate, dayWeight.lastReelEnd]);
  const focusSummary = useMemo(
    () => buildDayFocusStretches([...(runsByDate.get(addDays(anchorDate, -1)) ?? []), ...(runsByDate.get(anchorDate) ?? [])], read.uptime ?? [], anchorDate),
    [runsByDate, read.uptime, anchorDate],
  );
  const survivalKneeMin = useMemo(
    () => (route.page === 'settings' ? buildSurvivalCurve(allRuns, pullThresholdMs).kneeMin : undefined),
    [route.page, allRuns, pullThresholdMs],
  );

  useEffect(() => { setSelectedSittingId(undefined); }, [anchorDate]);

  const stepDay = useCallback((delta: -1 | 1) => {
    const next = addDays(anchorDate, delta);
    if (next <= today) navigate({ ...route, date: next === today ? undefined : next });
  }, [anchorDate, today, route]);

  const stepSitting = useCallback((delta: -1 | 1) => {
    if (route.page !== 'today' || dayWeight.sittings.length === 0) return;
    const ids = dayWeight.sittings.map((s) => s.run.id);
    const validSelected = selectedSittingId && ids.includes(selectedSittingId) ? selectedSittingId : undefined;
    const currentId = validSelected ?? dayWeight.longestPull?.run.id ?? ids[ids.length - 1]!;
    const idx = Math.max(0, ids.indexOf(currentId));
    setSelectedSittingId(ids[Math.max(0, Math.min(ids.length - 1, idx + delta))]);
  }, [route.page, dayWeight, selectedSittingId]);

  const onToday = useCallback(() => navigate({ ...route, date: undefined }), [route]);
  const onPage = useCallback((page: Page) => navigate({ ...route, page }), [route]);
  const onToggleQuiet = useCallback(() => updateSettings({ quietMode: !settings.quietMode }), [settings.quietMode, updateSettings]);
  const onToggleHelp = useCallback(() => setShowShortcuts((v) => !v), []);
  const onEscape = useCallback(() => setShowShortcuts(false), []);
  useAppKeyboard({ onStepDay: stepDay, onStepSitting: stepSitting, onToday, onPage, onToggleQuiet, onToggleHelp, onEscape });

  const handleDeleteSitting = useCallback(async (ids: string[]) => {
    await deleteVisits(ids);
    read.retry();
    storeStats.refresh();
  }, [read, storeStats]);

  const [systemDark, setSystemDark] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const isDark = theme === 'dark' || (theme === 'system' && systemDark);

  return (
    <MotionProvider>
      <div className="min-h-screen bg-background text-foreground">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col px-6 pb-16 sm:px-8">
          <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 py-7">
            <a href={buildHash({ page: 'today', rangeKind: '7d' })} className="justify-self-start text-[15px] font-semibold tracking-tight text-foreground no-underline">
              DoomGauge
            </a>
            <nav className="flex items-center gap-6" aria-label={copy.pageGroup}>
              {PAGES.map((page) => (
                <a
                  key={page}
                  href={buildHash({ ...route, page })}
                  aria-current={route.page === page ? 'page' : undefined}
                  className={cn(
                    'inline-flex items-center gap-1.5 border-b-2 py-1 text-sm no-underline transition-colors duration-150 motion-reduce:transition-none',
                    route.page === page ? 'border-foreground font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
                  )}
                >
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-3.5 w-3.5 shrink-0">
                    <path d={NAV_ITEMS[page].icon} />
                  </svg>
                  <span>{NAV_ITEMS[page].label}</span>
                </a>
              ))}
            </nav>
            <div className="flex items-center justify-self-end gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-mono">
                <button type="button" onClick={() => stepDay(-1)} aria-label={copy.previous} className="cursor-pointer px-1 hover:text-foreground">‹</button>
                <span className="min-w-[82px] text-center text-foreground">{formatDayShort(anchorDate)}</span>
                <button type="button" onClick={() => stepDay(1)} disabled={anchorDate >= today} aria-label={copy.next} className="cursor-pointer px-1 hover:text-foreground disabled:opacity-30">›</button>
              </span>
              <button type="button" onClick={onToggleQuiet} aria-pressed={settings.quietMode} title="Quiet / low-contrast lens (Q)" className={cn('cursor-pointer transition-colors hover:text-foreground motion-reduce:transition-none', settings.quietMode && 'font-medium text-foreground underline underline-offset-4')}>
                Quiet
              </button>
              <button type="button" onClick={() => setTheme(isDark ? 'light' : 'dark')} className="cursor-pointer transition-colors hover:text-foreground motion-reduce:transition-none">
                {isDark ? 'Light' : 'Dark'}
              </button>
            </div>
          </header>

          {showShortcuts ? (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border-y py-2 font-mono text-[11px] text-muted-foreground">
              <span>1–4 views · [ ] prev/next day · t today · ← → step sittings · q quiet mode · ? close</span>
              <button type="button" onClick={onEscape} aria-label="Close keyboard shortcuts" className="cursor-pointer text-foreground">×</button>
            </div>
          ) : null}

          <main className="pt-4">
            {read.status === 'loading' ? (
              <div className="flex flex-col gap-6 py-4" role="status">
                <span className="sr-only">{copy.loading}</span>
                <div className="h-16 w-48 bg-accent/60" />
                <div className="h-32 w-full bg-accent/50" />
              </div>
            ) : null}
            {read.status === 'error' || read.status === 'stale' ? <Notice kind="error" detail={read.error} onRetry={read.retry} /> : null}
            {savingIssues > 0 ? <Notice kind="saving" detail={copy.savingIssues(savingIssues)} /> : null}
            {!hostAccess.granted ? (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-bedtime/40 bg-bedtime/5 px-4 py-2.5 text-xs">
                <span>Site access for YouTube, Instagram, Facebook, and TikTok is off in this browser.</span>
                <button type="button" onClick={() => void hostAccess.request()} className="cursor-pointer rounded-md bg-foreground px-3 py-1 font-medium text-background">Allow site access</button>
              </div>
            ) : null}

            {read.visits ? (
              <>
                {route.page === 'today' ? (
                  <TodayPage
                    day={dayWeight} week={weekWeights} windDownMinutes={mirror.config.windDownMinutes}
                    pullThresholdMs={pullThresholdMs} ribbonMode={settings.ribbonMode} baseline={baseline}
                    circadian={circadian} focusSummary={focusSummary} markers={dayMarkers.markers}
                    selectedSittingId={selectedSittingId} onSelectSitting={setSelectedSittingId}
                    onRibbonMode={(ribbonMode) => updateSettings({ ribbonMode })} onToggleMarker={dayMarkers.toggle}
                    onSelectDate={(date) => navigate({ ...route, date: date === today ? undefined : date })}
                    onOpenSittings={() => navigate({ ...route, page: 'sittings' })}
                  />
                ) : null}
                {route.page === 'sittings' ? (
                  <SittingsPage
                    runsByDate={runsByDate} anchorDate={anchorDate} rangeKind={route.rangeKind}
                    platform={route.platform} trackedPlatforms={mirror.config.platforms} windDownMinutes={mirror.config.windDownMinutes} pullThresholdMs={pullThresholdMs}
                    onRangeKind={(rangeKind) => navigate({ ...route, rangeKind })}
                    onPlatform={(platform) => navigate({ ...route, platform })} onDeleteSitting={handleDeleteSitting}
                  />
                ) : null}
                {route.page === 'trends' ? (
                  <TrendsPage
                    visits={read.visits} runs={allRuns} runsByDate={runsByDate} uptime={read.uptime ?? []}
                    markers={dayMarkers.markers} anchorDate={anchorDate} config={mirror.config} pullThresholdMs={pullThresholdMs}
                  />
                ) : null}
                {route.page === 'settings' ? (
                  <SettingsPage
                    settings={settings} mirror={mirror.config} visits={read.visits} uptime={read.uptime ?? []}
                    markers={dayMarkers.markers} stats={storeStats.stats} personalPullMs={personalPullMs}
                    pullThresholdMs={pullThresholdMs} survivalKneeMin={survivalKneeMin} medianLastMin={circadian?.medianLastMin}
                    today={today} onSettings={updateSettings} onMirror={mirror.update} onImported={read.retry}
                    onRefreshStats={storeStats.refresh}
                  />
                ) : null}
              </>
            ) : null}
          </main>
        </div>
      </div>
    </MotionProvider>
  );
}
