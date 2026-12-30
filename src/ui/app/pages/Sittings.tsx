// Sittings view — day-grouped sitting log with color-coded platform marks, unified filters,
// honest filtered-vs-full day totals, coexisting signal badges, and responsive exact Spark-Strip.

import { Fragment, useEffect, useMemo, useState } from 'react';

import type { TrackedPlatforms } from '../../../shared/mirror';
import { addDays, dayCount } from '../../../shared/time';
import { PLATFORMS, type Platform } from '../../../shared/visit';
import type { Run } from '../../analysis/runs';
import { isHuntingSitting } from '../../analysis/sittingState';
import type { SittingWeight } from '../../analysis/sittingWeight';
import { buildDayWeight } from '../../analysis/weight';
import { copy } from '../../copy';
import { formatClock, formatDayShort, formatDuration, formatPercent } from '../../format';
import { cn } from '../../lib/cn';
import { RANGE_DAYS, RANGE_KINDS } from '../../summarize';
import { PlatformTrail, SignalBadges } from '../platformMarks';
import type { AppRangeKind } from '../router';
import { SparkStrip } from '../SparkStrip';
import { SittingDetail } from './SittingDetail';
import { SittingsFilterBar, type SignalFilter } from './SittingsFilterBar';

interface SittingsPageProps {
  runsByDate: Map<string, Run[]>; anchorDate: string; rangeKind: AppRangeKind;
  platform?: Platform; trackedPlatforms?: TrackedPlatforms; windDownMinutes: number; pullThresholdMs: number;
  onRangeKind: (kind: AppRangeKind) => void; onPlatform: (platform?: Platform) => void;
  onDeleteSitting: (ids: string[]) => Promise<void>;
}

const PAGE_SIZE = 30;

function matchesSignal(sitting: SittingWeight, filter: SignalFilter): boolean {
  if (filter === 'pulls') return sitting.isDeepPull;
  if (filter === 'hunting') return isHuntingSitting(sitting);
  if (filter === 'rebounds') return sitting.run.returnedAfterMs !== undefined;
  if (filter === 'hops') return sitting.run.platforms.length > 1;
  if (filter === 'late') return sitting.pastWindDown;
  return true;
}

export function SittingsPage({ runsByDate, anchorDate, rangeKind, platform, trackedPlatforms, windDownMinutes, pullThresholdMs, onRangeKind, onPlatform, onDeleteSitting }: SittingsPageProps) {
  const [signalFilter, setSignalFilter] = useState<SignalFilter>('all');
  const [expandedId, setExpandedId] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(0);

  useEffect(() => {
    setPage(0);
    setExpandedId(undefined);
  }, [anchorDate, rangeKind, platform, signalFilter]);

  const allWindowSittings = useMemo(() => {
    const days = RANGE_DAYS[rangeKind];
    const fromDate = addDays(anchorDate, -(days - 1));
    const out: SittingWeight[] = [];
    const totalDays = dayCount(fromDate, anchorDate);
    for (let offset = totalDays - 1; offset >= 0; offset--) {
      const date = addDays(fromDate, offset);
      const day = buildDayWeight(runsByDate, date, windDownMinutes, pullThresholdMs);
      for (let i = day.sittings.length - 1; i >= 0; i--) out.push(day.sittings[i]!);
    }
    return out;
  }, [runsByDate, anchorDate, rangeKind, windDownMinutes, pullThresholdMs]);

  const platformSittings = useMemo(
    () => (platform ? allWindowSittings.filter((s) => s.run.platforms.includes(platform)) : allWindowSittings),
    [allWindowSittings, platform],
  );

  const visiblePlatforms = useMemo(() => {
    if (!trackedPlatforms) return PLATFORMS;
    const seen = new Set<Platform>();
    for (const s of allWindowSittings) for (const p of s.run.platforms) seen.add(p);
    return PLATFORMS.filter((p) => trackedPlatforms[p] || seen.has(p) || p === platform);
  }, [trackedPlatforms, allWindowSittings, platform]);

  const counts = useMemo(() => ({
    all: platformSittings.length,
    pulls: platformSittings.filter((s) => s.isDeepPull).length,
    hunting: platformSittings.filter((s) => isHuntingSitting(s)).length,
    rebounds: platformSittings.filter((s) => s.run.returnedAfterMs !== undefined).length,
    hops: platformSittings.filter((s) => s.run.platforms.length > 1).length,
    late: platformSittings.filter((s) => s.pastWindDown).length,
  }), [platformSittings]);

  useEffect(() => {
    if (signalFilter !== 'all' && counts[signalFilter] === 0) setSignalFilter('all');
  }, [signalFilter, counts]);

  const sittings = useMemo(
    () => (signalFilter === 'all' ? platformSittings : platformSittings.filter((s) => matchesSignal(s, signalFilter))),
    [platformSittings, signalFilter],
  );

  const { fullDayTotals, shownDayTotals } = useMemo(() => {
    const full = new Map<string, number>();
    const shown = new Map<string, number>();
    for (const s of allWindowSittings) full.set(s.run.date, (full.get(s.run.date) ?? 0) + s.run.activeMs);
    for (const s of sittings) shown.set(s.run.date, (shown.get(s.run.date) ?? 0) + s.run.activeMs);
    return { fullDayTotals: full, shownDayTotals: shown };
  }, [allWindowSittings, sittings]);

  const isFiltered = signalFilter !== 'all' || platform !== undefined;
  const totalMs = sittings.reduce((sum, s) => sum + s.run.activeMs, 0);
  const watchedTotal = sittings.reduce((sum, s) => sum + s.watchedCount, 0);
  const skippedTotal = sittings.reduce((sum, s) => sum + s.fastSkips, 0);
  const pages = Math.max(1, Math.ceil(sittings.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const visible = sittings.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-5">
          <h1 className="m-0 font-sans text-3xl font-semibold tracking-[-0.025em] tabular-nums">{formatDuration(totalMs)}</h1>
          <span className="text-sm tabular-nums text-muted-foreground">
            {sittings.length} {sittings.length === 1 ? 'sitting' : 'sittings'}{isFiltered ? ' shown' : ''}
            {watchedTotal + skippedTotal > 0 ? ` · ${formatPercent(skippedTotal / (watchedTotal + skippedTotal))} skipped (<3s)` : ''}
          </span>
        </div>
        <div className="inline-flex items-center gap-0.5 rounded-md border bg-accent/65 p-0.5 text-xs" role="group" aria-label="Range">
          {RANGE_KINDS.map((kind) => (
            <button
              key={kind} type="button" onClick={() => onRangeKind(kind)} aria-pressed={rangeKind === kind}
              className={cn('h-7 cursor-pointer rounded-[5px] px-2.5 text-xs transition-colors motion-reduce:transition-none', rangeKind === kind ? 'bg-background font-medium text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground')}
            >
              {copy.ranges[kind]}
            </button>
          ))}
        </div>
      </div>

      {/* Concentric coss-style Frame wrapping ReUI toolbar + ruled sitting ledger */}
      <div className="rounded-[14px] border bg-accent/35 p-1.5">
        <div className="overflow-hidden rounded-[10px] border bg-background">
          <div className="border-b bg-accent/25 px-4 py-3">
            <SittingsFilterBar signalFilter={signalFilter} counts={counts} platform={platform} platforms={visiblePlatforms} onSignalFilter={setSignalFilter} onPlatform={onPlatform} />
          </div>

          {sittings.length === 0 ? (
            <div className="flex flex-col items-center gap-2.5 px-4 py-10 text-center text-sm text-muted-foreground">
              <span>{isFiltered ? 'No sittings match these filters.' : 'No sittings recorded in this window.'}</span>
              {isFiltered ? (
                <button type="button" onClick={() => { setSignalFilter('all'); onPlatform(undefined); }} className="h-7 cursor-pointer rounded-md border bg-background px-3 text-xs font-medium text-foreground hover:bg-accent">
                  Clear filters
                </button>
              ) : null}
            </div>
          ) : (
            <div className="overflow-x-auto">
            <div className="flex min-w-[740px] flex-col">
              <div className="grid grid-cols-[112px_68px_68px_64px_64px_1fr_196px] gap-x-4 border-b bg-accent/40 px-4 py-2 text-xs font-medium text-muted-foreground">
                <span>Window</span><span>App</span><span className="text-right">Active</span><span className="text-right">Watched</span>
                <span className="text-right" title="Skipped under 3 seconds">Skipped</span><span>Sequence</span><span className="text-right">Signals</span>
              </div>
              {visible.map((sitting, index) => {
                const expanded = expandedId === sitting.run.id;
                const prevDate = index > 0 ? visible[index - 1]!.run.date : undefined;
                const showDayHeader = sitting.run.date !== prevDate;
                const dayFull = fullDayTotals.get(sitting.run.date) ?? 0;
                const dayShown = shownDayTotals.get(sitting.run.date) ?? 0;
                return (
                  <Fragment key={sitting.run.id}>
                    {showDayHeader ? (
                      <div className={cn('flex items-baseline justify-between border-b bg-accent/30 px-4 py-1.5 text-xs', index > 0 && 'border-t')}>
                        <span className="font-medium text-foreground">{formatDayShort(sitting.run.date)}</span>
                        <span className="tabular-nums text-muted-foreground">
                          {isFiltered && dayShown < dayFull
                            ? `${formatDuration(dayShown)} shown of ${formatDuration(dayFull)}`
                            : formatDuration(dayFull)}
                        </span>
                      </div>
                    ) : null}
                    <div className="border-b last:border-b-0">
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? undefined : sitting.run.id)}
                        aria-expanded={expanded}
                        className={cn(
                          'grid w-full cursor-pointer grid-cols-[112px_68px_68px_64px_64px_1fr_196px] items-center gap-x-4 border-l-2 px-3.5 py-3 text-left text-sm transition-colors hover:bg-[var(--hover-surface)] motion-reduce:transition-none',
                          expanded ? 'border-l-pull-watched bg-accent/25' : 'border-l-transparent hover:border-l-border-strong',
                        )}
                      >
                        <span className="font-mono text-xs text-muted-foreground">{formatClock(sitting.run.start)}–{formatClock(sitting.run.end)}</span>
                        <PlatformTrail sitting={sitting} iconOnly />
                        <span className={cn('text-right font-medium tabular-nums', sitting.isDeepPull && 'text-pull-watched')}>{formatDuration(sitting.run.activeMs)}</span>
                        <span className="text-right text-xs tabular-nums text-foreground">{sitting.watchedCount}</span>
                        <span className={cn('text-right text-xs tabular-nums', sitting.fastSkips > 0 ? 'text-muted-foreground' : 'text-muted-foreground/45')} title={sitting.fastSkips > 0 ? `${sitting.fastSkips} skipped under 3 seconds` : 'None skipped'}>
                          {sitting.fastSkips > 0 ? sitting.fastSkips : '—'}
                        </span>
                        <span className="flex min-w-0 items-center overflow-hidden"><SparkStrip sitting={sitting} height={16} /></span>
                        <span className="flex justify-end"><SignalBadges sitting={sitting} windDownMinutes={windDownMinutes} pullThresholdMs={pullThresholdMs} /></span>
                      </button>
                      {expanded ? (
                        <div className="border-t bg-accent/20 px-4">
                          <SittingDetail sitting={sitting} onDelete={async (ids) => { await onDeleteSitting(ids); setExpandedId(undefined); }} />
                        </div>
                      ) : null}
                    </div>
                  </Fragment>
                );
              })}
              {pages > 1 ? (
                <div className="flex items-center justify-end gap-4 border-t bg-accent/20 px-4 py-2.5 font-mono text-xs text-muted-foreground">
                  <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)} className="cursor-pointer disabled:opacity-40">← Prev</button>
                  <span>{current + 1} / {pages}</span>
                  <button type="button" disabled={current >= pages - 1} onClick={() => setPage(current + 1)} className="cursor-pointer disabled:opacity-40">Next →</button>
                </div>
              ) : null}
            </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
