// DoomGauge App — The Weight Canvas. One whisper-quiet top bar, 4 calm views (Today, Sittings,
// Trends, Settings), zero sidebar, zero cards, zero pill badges, zero fake Account widget.

import { useEffect, useMemo } from 'react';

import { addDays, localDateKey } from '../shared/time';
import { buildRuns } from './analysis/runs';
import { buildDayWeight, buildWeekWeights } from './analysis/weight';
import { recordedDays } from './analysis/weeks';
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
import { useMirrorConfig, useSettings } from './app/useSettings';

const NAV_LABELS: Record<Page, string> = {
  today: 'Today',
  sittings: 'Sittings',
  trends: 'Trends',
  settings: 'Settings',
};

export function App() {
  const [settings, updateSettings] = useSettings();
  const mirror = useMirrorConfig();
  const [theme, setTheme] = useTheme();
  const route = useRoute(settings.openOn);
  const today = localDateKey(Date.now());
  const anchorDate = route.date && route.date <= today ? route.date : today;

  // Fetch up to 90 days ending at anchorDate (well inside MAX_QUERY_DAYS = 400).
  const fetchRange = useMemo(
    () => ({ fromDate: addDays(anchorDate, -89), toDate: anchorDate }),
    [anchorDate],
  );
  const read = useVisits(fetchRange, false);

  const allRuns = useMemo(
    () => (read.visits ? buildRuns(read.visits, settings.sessionGapMs) : []),
    [read.visits, settings.sessionGapMs],
  );
  const dayWeight = useMemo(
    () => buildDayWeight(allRuns, anchorDate, settings.windDownMinutes),
    [allRuns, anchorDate, settings.windDownMinutes],
  );
  const weekWeights = useMemo(
    () => buildWeekWeights(allRuns, anchorDate, settings.windDownMinutes),
    [allRuns, anchorDate, settings.windDownMinutes],
  );
  const daysRecorded = useMemo(() => (read.visits ? recordedDays(read.visits) : 0), [read.visits]);

  const stepDay = (delta: -1 | 1) => {
    const next = addDays(anchorDate, delta);
    if (next > today) {
      return;
    }
    navigate({ ...route, date: next === today ? undefined : next });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (event.key === '[') {
        stepDay(-1);
        return;
      }
      if (event.key === ']') {
        stepDay(1);
        return;
      }
      const index = Number(event.key);
      if (Number.isInteger(index) && index >= 1 && index <= PAGES.length) {
        navigate({ ...route, page: PAGES[index - 1]! });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const isDark = theme === 'dark' || (theme === 'system' && typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches);
  const toggleTheme = () => setTheme(isDark ? 'light' : 'dark');

  return (
    <MotionProvider>
      <div className="min-h-screen bg-background text-foreground">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col px-6 pb-16 sm:px-8">
          <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 py-7">
            <a href={buildHash({ page: 'today', rangeKind: '7d' })} className="justify-self-start text-[15px] font-semibold tracking-tight text-foreground no-underline">
              DoomGauge
            </a>

            <nav className="flex items-center gap-7" aria-label={copy.pageGroup}>
              {PAGES.map((page) => {
                const active = route.page === page;
                return (
                  <a
                    key={page}
                    href={buildHash({ ...route, page })}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'border-b-2 py-1 text-sm no-underline transition-colors duration-150 motion-reduce:transition-none',
                      active ? 'border-foreground font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {NAV_LABELS[page]}
                  </a>
                );
              })}
            </nav>

            <div className="flex items-center justify-self-end gap-5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-2 font-mono">
                <button type="button" onClick={() => stepDay(-1)} aria-label={copy.previous} className="cursor-pointer px-1 hover:text-foreground">‹</button>
                <span className="min-w-[82px] text-center text-foreground">{formatDayShort(anchorDate)}</span>
                <button type="button" onClick={() => stepDay(1)} disabled={anchorDate >= today} aria-label={copy.next} className="cursor-pointer px-1 hover:text-foreground disabled:opacity-30">›</button>
              </span>
              <button type="button" onClick={toggleTheme} className="cursor-pointer transition-colors hover:text-foreground motion-reduce:transition-none">
                {isDark ? 'Light' : 'Dark'}
              </button>
            </div>
          </header>

          <main className="pt-4">
            {read.status === 'loading' ? (
              <div className="flex flex-col gap-6 py-4" role="status">
                <span className="sr-only">{copy.loading}</span>
                <div className="h-16 w-48 bg-accent/60" />
                <div className="h-32 w-full bg-accent/50" />
              </div>
            ) : null}

            {read.status === 'error' || read.status === 'stale' ? (
              <Notice kind="error" detail={read.error} onRetry={read.retry} />
            ) : null}

            {read.visits ? (
              <>
                {route.page === 'today' ? (
                  <TodayPage
                    day={dayWeight}
                    week={weekWeights}
                    windDownMinutes={settings.windDownMinutes}
                    onSelectDate={(date) => navigate({ ...route, date: date === today ? undefined : date })}
                    onOpenSittings={() => navigate({ ...route, page: 'sittings' })}
                  />
                ) : null}
                {route.page === 'sittings' ? (
                  <SittingsPage
                    allRuns={allRuns}
                    anchorDate={anchorDate}
                    rangeKind={route.rangeKind}
                    platform={route.platform}
                    windDownMinutes={settings.windDownMinutes}
                    onRangeKind={(rangeKind) => navigate({ ...route, rangeKind })}
                    onPlatform={(platform) => navigate({ ...route, platform })}
                  />
                ) : null}
                {route.page === 'trends' ? (
                  <TrendsPage
                    visits={read.visits}
                    anchorDate={anchorDate}
                    sessionGapMs={settings.sessionGapMs}
                    windDownMinutes={settings.windDownMinutes}
                  />
                ) : null}
                {route.page === 'settings' ? (
                  <SettingsPage
                    settings={settings}
                    mirror={mirror.config}
                    visitCount={read.visits.length}
                    recordedDays={daysRecorded}
                    today={today}
                    onSettings={updateSettings}
                    onMirror={mirror.update}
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
