// The app frame: sidebar with pages and platforms, top bar with range, dates, filters and the
// read time. Everything navigates by changing the route.

import { Activity, CalendarDays, ChevronRight, Eye, Keyboard, LayoutGrid, List, Moon, PanelLeft, Settings as SettingsIcon, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';

import { addDays } from '../../shared/time';
import { PLATFORMS } from '../../shared/visit';
import { Button } from '../components/button';
import { ToggleGroup, ToggleGroupItem } from '../components/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger } from '../components/tooltip';
import { copy } from '../copy';
import { formatClock, formatDateLong, formatRangeLabel } from '../format';
import { Swatch } from '../glyphs';
import { cn } from '../lib/cn';
import { RANGE_DAYS } from '../summarize';
import { Account } from './Account';
import { FilterBar } from './FilterBar';
import { buildHash, PAGES, RANGE_KINDS, type Page, type Route } from './router';

const NAV_PAGES = PAGES.filter((page) => page !== 'settings');
const ICONS: Record<Page, typeof Activity> = { overview: LayoutGrid, time: CalendarDays, runs: Activity, nights: Moon, viewing: Eye, records: List, trends: TrendingUp, settings: SettingsIcon };

function navItem(label: string, active: boolean, href: string, collapsed: boolean, index?: number, lead?: ReactNode) {
  const link = (
    <a
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex h-10 items-center gap-3 rounded-lg px-3 text-sm no-underline transition-colors duration-150 motion-reduce:transition-none',
        collapsed && 'justify-center px-0',
        active ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground',
      )}
    >
      {lead}
      {collapsed ? <span className="sr-only">{label}</span> : <span className="truncate">{label}</span>}
      {index !== undefined && !collapsed ? <span className="ml-auto font-mono text-xs text-muted-foreground">{index}</span> : null}
    </a>
  );
  if (!collapsed) return <span key={href}>{link}</span>;
  return (
    <Tooltip key={href}>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{label}{index !== undefined ? <span className="ml-2 font-mono text-muted-foreground">{index}</span> : null}</TooltipContent>
    </Tooltip>
  );
}

interface SidebarProps {
  route: Route;
  collapsed: boolean;
  name: string;
  onSettings: () => void;
  onExport: () => void;
  onKeys: () => void;
}

export function Sidebar({ route, collapsed, name, onSettings, onExport, onKeys }: SidebarProps) {
  const base = (page: Page): Route => ({ ...route, page, platformPage: undefined, day: undefined, drawer: undefined });
  return (
    <aside className={cn('flex h-full flex-none flex-col gap-6 py-4 transition-[width] duration-200 motion-reduce:transition-none', collapsed ? 'w-16 px-2' : 'w-[248px] px-3')}>
      <div className={cn('flex h-10 items-center gap-3', collapsed ? 'justify-center' : 'px-3')}>
        <span className="inline-flex size-7 flex-none items-center justify-center rounded-lg bg-run/20"><Swatch kind="run" /></span>
        {collapsed ? null : <span className="text-base font-semibold tracking-tight">{copy.app.title}</span>}
      </div>
      <nav className="flex flex-col gap-1" aria-label={copy.pageGroup}>
        {NAV_PAGES.map((page, index) => {
          const Icon = ICONS[page];
          return navItem(copy.app.nav[page], route.page === page && !route.platformPage, buildHash(base(page)), collapsed, index + 1, <Icon className="size-[18px] flex-none" strokeWidth={1.75} aria-hidden="true" />);
        })}
      </nav>
      <div className="flex flex-col gap-1">
        {collapsed ? <span className="mx-auto mb-1 h-px w-6 bg-border" aria-hidden="true" /> : <span className="px-3 pb-1 text-xs uppercase tracking-wide text-muted-foreground">{copy.app.platformsGroup}</span>}
        {PLATFORMS.map((platform) => navItem(copy.platforms[platform], route.platformPage === platform, buildHash({ ...base('overview'), platformPage: platform }), collapsed, undefined, <span className="inline-flex size-[18px] flex-none items-center justify-center"><Swatch kind={platform} className="size-3 rounded-[3px]" /></span>))}
      </div>
      <div className="mt-auto">
        <Account name={name} subtitle={copy.app.accountSubtitle} collapsed={collapsed} active={route.page === 'settings'} onSettings={onSettings} onExport={onExport} onKeys={onKeys} />
      </div>
    </aside>
  );
}

interface Crumb {
  label: string;
  route?: Route;
}

export function Breadcrumb({ route, title }: { route: Route; title: string }) {
  const crumbs: Crumb[] = [{ label: copy.app.title, route: { ...route, page: 'overview', platformPage: undefined, day: undefined, drawer: undefined } }];
  if (route.platformPage) {
    crumbs.push({ label: copy.platforms[route.platformPage], route: route.day || route.drawer ? { ...route, day: undefined, drawer: undefined } : undefined });
  } else {
    crumbs.push({ label: title, route: route.day || route.drawer ? { ...route, day: undefined, drawer: undefined } : undefined });
  }
  if (route.day) {
    crumbs.push({ label: formatDateLong(route.day) });
  }
  return (
    <nav aria-label={copy.app.breadcrumb} className="flex min-w-0 items-center gap-1.5 text-sm">
      {crumbs.map((crumb, index) => (
        <span key={`${crumb.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
          {index > 0 ? <ChevronRight className="size-3.5 flex-none text-muted-foreground" aria-hidden="true" /> : null}
          {crumb.route ? (
            <a href={buildHash(crumb.route)} className="truncate text-muted-foreground no-underline transition-colors hover:text-foreground motion-reduce:transition-none">{crumb.label}</a>
          ) : (
            <span className="truncate font-semibold" aria-current="page">{crumb.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

interface TopbarProps {
  title: string;
  route: Route;
  today: string;
  readAt?: number;
  collapsed: boolean;
  onToggleSidebar: () => void;
  onRoute: (next: Route) => void;
  onKeys: () => void;
}

export function Topbar({ title, route, today, readAt, collapsed, onToggleSidebar, onRoute, onKeys }: TopbarProps) {
  const custom = route.from !== undefined && route.to !== undefined && !RANGE_KINDS.includes(route.rangeKind) ? true : route.from !== undefined;
  const toDate = route.to ?? today;
  const days = RANGE_DAYS[route.rangeKind];
  const fromDate = route.from ?? addDays(toDate, -(days - 1));
  const canLater = toDate < today;
  const step = (direction: 1 | -1) => {
    const next = addDays(toDate, direction * days);
    onRoute({ ...route, from: undefined, to: next > today ? today : next, day: undefined, drawer: undefined });
  };
  return (
    <header className="flex flex-wrap items-center gap-3.5 border-b px-4 py-3">
      <Button variant="ghost" size="icon" className="size-8" aria-label={copy.app.sidebarToggle} aria-pressed={collapsed} onClick={onToggleSidebar}><PanelLeft className="size-4" strokeWidth={1.75} aria-hidden="true" /></Button>
      <span className="h-5 w-px bg-border" aria-hidden="true" />
      <Breadcrumb route={route} title={title} />
      <span className="h-5 w-px bg-border" aria-hidden="true" />
      <ToggleGroup type="single" value={custom ? 'custom' : route.rangeKind} onValueChange={(next) => {
        if (next === 'custom') onRoute({ ...route, from: fromDate, to: toDate, day: undefined, drawer: undefined });
        else if (next) onRoute({ ...route, rangeKind: next as Route['rangeKind'], from: undefined, to: route.to, day: undefined, drawer: undefined });
      }} aria-label={copy.rangeGroup}>
        {RANGE_KINDS.map((kind) => <ToggleGroupItem key={kind} value={kind}>{copy.ranges[kind]}</ToggleGroupItem>)}
        <ToggleGroupItem value="custom">{copy.customRange}</ToggleGroupItem>
      </ToggleGroup>
      {custom ? (
        <span className="inline-flex items-center gap-2 text-sm">
          <label className="inline-flex items-center gap-1.5 text-muted-foreground">{copy.app.customFrom}<input type="date" className="h-7 rounded-md border bg-card px-2 text-foreground" value={fromDate} max={toDate} onChange={(event) => { if (event.target.value) onRoute({ ...route, from: event.target.value, to: toDate }); }} /></label>
          <label className="inline-flex items-center gap-1.5 text-muted-foreground">{copy.app.customTo}<input type="date" className="h-7 rounded-md border bg-card px-2 text-foreground" value={toDate} min={fromDate} max={today} onChange={(event) => { if (event.target.value) onRoute({ ...route, from: fromDate, to: event.target.value }); }} /></label>
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5">
          <Button size="icon" aria-label={copy.previous} onClick={() => step(-1)}>‹</Button>
          <span className="min-w-[150px] text-center text-sm">{formatRangeLabel(fromDate, toDate)}</span>
          <Button size="icon" aria-label={copy.next} disabled={!canLater} onClick={() => step(1)}>›</Button>
        </span>
      )}
      <FilterBar rules={route.rules} onChange={(rules) => onRoute({ ...route, rules, drawer: undefined })} hidden={route.platformPage ? ['platform'] : []} />
      <span className="ml-auto inline-flex items-center gap-1 text-xs text-muted-foreground">
        {readAt !== undefined ? <span>{copy.app.readAt(formatClock(readAt))}</span> : null}
        <Button variant="ghost" size="icon" className="size-7" onClick={onKeys} aria-label={copy.app.keysTitle}><Keyboard className="size-4" strokeWidth={1.75} aria-hidden="true" /></Button>
      </span>
    </header>
  );
}
