// The app (R23): one page, the route is the view, every block fed by one model.

import { useEffect, useMemo, useState } from 'react';

import { addDays, localDateKey } from '../shared/time';
import { Dialog, DialogContent } from './components/dialog';
import { ScrollArea } from './components/scroll-area';
import { Skeleton } from './components/skeleton';
import { TooltipProvider } from './components/tooltip';
import { copy } from './copy';
import { MotionProvider } from './motion';
import { Notice } from './Notice';
import { DayView } from './review/DayView';
import { Records } from './review/Records';
import { activeRuleCount } from './analysis/filters';
import { buildReviewModel, extendedRange } from './review/model';
import { readAllVisits } from '#activity';
import { buildVisitsExport, downloadExport, exportFilename, localTimeZone } from './exportJson';
import { RANGE_DAYS, type DateRange } from './summarize';
import { useVisits } from './useVisits';
import { Drawer } from './app/Drawer';
import { resolveEvidence } from './app/evidence';
import { Block } from './app/Instrument';
import { NightsPage } from './app/pages/Nights';
import { OverviewPage } from './app/pages/Overview';
import { RunsPage } from './app/pages/Runs';
import { SettingsPage } from './app/pages/Settings';
import { TimePage } from './app/pages/Time';
import { TrendsPage } from './app/pages/Trends';
import { ViewingPage } from './app/pages/Viewing';
import { navigate, PAGES, useRoute, type PageProps, type Route } from './app/router';
import { Sidebar, Topbar } from './app/Shell';
import { useSettings } from './app/useSettings';

const SIDEBAR_KEY = 'doomgauge.sidebar';

function routeRange(route: Route, today: string): DateRange {
  if (route.from && route.to) {
    return { fromDate: route.from, toDate: route.to };
  }
  const toDate = route.to ?? today;
  return { fromDate: addDays(toDate, -(RANGE_DAYS[route.rangeKind] - 1)), toDate };
}

export function App() {
  const [settings, updateSettings] = useSettings();
  const route = useRoute(settings.openOn);
  const today = localDateKey(Date.now());
  const range = useMemo(() => routeRange(route, today), [route, today]);
  const extended = useMemo(() => extendedRange(range, today), [range, today]);
  const read = useVisits(extended, false);
  const rules = useMemo(() => (route.platformPage ? [{ field: 'platform' as const, operator: 'in' as const, values: [route.platformPage] }, ...route.rules.filter((rule) => rule.field !== 'platform')] : route.rules), [route.platformPage, route.rules]);
  const model = useMemo(
    () => (read.visits ? buildReviewModel(read.visits, range, rules, read.readAt ?? Date.now(), settings, read.uptime ?? []) : undefined),
    // Only sessionGapMs and nightWindow affect derived analytics; openOn/displayName do not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [read.visits, read.uptime, read.readAt, range, rules, settings.sessionGapMs, settings.nightWindow],
  );
  const evidence = useMemo(() => (model && route.drawer ? resolveEvidence(route.drawer, model) : undefined), [model, route.drawer]);
  const [keysOpen, setKeysOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_KEY) === 'collapsed';
    } catch {
      return false;
    }
  });
  const toggleSidebar = () => setCollapsed((previous) => {
    const next = !previous;
    try {
      localStorage.setItem(SIDEBAR_KEY, next ? 'collapsed' : 'open');
    } catch {
      // The choice still holds for this page.
    }
    return next;
  });
  const day = model && route.day ? model.days.find((row) => row.date === route.day) : undefined;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (event.key === '?') { setKeysOpen((open) => !open); return; }
      if ((event.ctrlKey || event.metaKey) && (event.key === 'b' || event.key === 'B')) { event.preventDefault(); toggleSidebar(); return; }
      if (event.key === 'Escape' && route.drawer) { navigate({ ...route, drawer: undefined }); return; }
      if (event.key === '[' || event.key === ']') {
        const days = RANGE_DAYS[route.rangeKind];
        const toDate = route.to ?? today;
        const next = addDays(toDate, event.key === ']' ? days : -days);
        if (event.key === ']' && toDate >= today) return;
        navigate({ ...route, from: undefined, to: next > today ? today : next, day: undefined, drawer: undefined });
        return;
      }
      const index = Number(event.key);
      if (Number.isInteger(index) && index >= 1 && index <= PAGES.length && !event.metaKey && !event.ctrlKey && !event.altKey) {
        navigate({ ...route, page: PAGES[index - 1]!, platformPage: undefined, day: undefined, drawer: undefined });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [route, today]);

  const title = route.platformPage ? copy.platforms[route.platformPage] : copy.app.nav[route.page];
  const pageProps: PageProps | undefined = model ? {
    model,
    route,
    today,
    settings,
    openDrawer: (key) => navigate({ ...route, drawer: key }),
    openDay: (date) => navigate({ ...route, day: date, drawer: undefined }),
  } : undefined;

  return (
    <TooltipProvider>
      <MotionProvider>
        <div className="flex h-screen gap-2 overflow-hidden bg-background p-2 pl-0">
          <Sidebar
            route={route}
            collapsed={collapsed}
            name={settings.displayName}
            onSettings={() => navigate({ ...route, page: 'settings', platformPage: undefined, day: undefined, drawer: undefined })}
            onExport={() => {
              void readAllVisits()
                .then((visits) => downloadExport(buildVisitsExport(visits, Date.now(), localTimeZone()), exportFilename('visits', today)))
                .catch((cause: unknown) => console.error('[DoomGauge] visit export failed', cause));
            }}
            onKeys={() => setKeysOpen(true)}
          />
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card shadow-sm">
            <Topbar title={title} route={route} today={today} readAt={read.readAt} collapsed={collapsed} onToggleSidebar={toggleSidebar} onRoute={navigate} onKeys={() => setKeysOpen(true)} />
            <ScrollArea className="flex-1">
            <main className="flex min-h-full min-w-0 flex-col gap-7 px-6 py-5">
              {read.status === 'loading' ? (
                <div className="flex flex-col gap-7" role="status">
                  <span className="sr-only">{copy.loading}</span>
                  <div className="grid grid-cols-2 gap-6 md:grid-cols-3 xl:grid-cols-5">{[0, 1, 2, 3, 4].map((index) => <Skeleton key={index} className="h-28" />)}</div>
                  <Skeleton className="h-72" />
                </div>
              ) : null}
              {read.status === 'error' || read.status === 'stale' ? <Notice kind="error" detail={read.error} onRetry={read.retry} /> : null}
              {pageProps && model ? (
                day ? <DayView day={day} repeatIds={model.repeats.ids} onBack={() => navigate({ ...route, day: undefined })} /> : (
                  <>
                    {model.visits.length === 0 && route.page !== 'settings' ? <Notice kind="empty" title={copy.app.empty} /> : null}
                    {route.page === 'overview' ? <OverviewPage {...pageProps} /> : null}
                    {route.page === 'time' ? <TimePage {...pageProps} /> : null}
                    {route.page === 'runs' ? <RunsPage {...pageProps} /> : null}
                    {route.page === 'nights' ? <NightsPage {...pageProps} /> : null}
                    {route.page === 'viewing' ? <ViewingPage {...pageProps} /> : null}
                    {route.page === 'records' ? <Block title={copy.app.blocks.records}><Records visits={model.visits} repeatIds={model.repeats.ids} onVisit={(id) => pageProps.openDrawer(`visit:${id}`)} /></Block> : null}
                    {route.page === 'trends' ? <TrendsPage {...pageProps} /> : null}
                    {route.page === 'settings' ? <SettingsPage {...pageProps} onSettings={updateSettings} /> : null}
                  </>
                )
              ) : null}
              <footer className="mt-auto flex flex-wrap gap-x-5 gap-y-1 border-t pt-4 text-xs text-muted-foreground">
                {model ? <span>{copy.review.footer.visits(model.visits.length)} · {copy.review.footer.interrupted(model.interrupted)} · {copy.app.sessionGap(copy.app.settings.gaps[settings.sessionGapMs] ?? '')} · {copy.app.settings.windows[settings.nightWindow]}</span> : null}
                {model && activeRuleCount(route.rules) > 0 ? <span>{copy.review.filtersActive(activeRuleCount(route.rules))}</span> : null}
                <span className="ml-auto">{copy.review.footer.local}</span>
              </footer>
            </main>
            </ScrollArea>
          </div>
        </div>
        <Drawer evidence={evidence} onClose={() => navigate({ ...route, drawer: undefined })} onDay={(date) => navigate({ ...route, day: date, drawer: undefined })} onVisit={(id) => navigate({ ...route, drawer: `visit:${id}` })} />
        <Dialog open={keysOpen} onOpenChange={setKeysOpen}>
          <DialogContent className="left-1/2 top-1/3 w-[360px] -translate-x-1/2" title={copy.app.keysTitle} closeLabel={copy.popup.dialogs.close}>
            <div className="flex flex-col gap-1.5 font-mono text-sm">{copy.app.keysList.map(([a, b, what]) => <span key={what}><span>{a}{b ? ` ${b}` : ''}</span> <span className="text-muted-foreground">{what}</span></span>)}</div>
          </DialogContent>
        </Dialog>
      </MotionProvider>
    </TooltipProvider>
  );
}
