// Sittings view — day-grouped sitting log with color-coded platform marks, unified filters,
// honest filtered-vs-full day totals, coexisting signal badges, and responsive exact Spark-Strip.

import { Fragment, useEffect, useMemo, useState } from 'react';

import { addDays, dayCount } from '../../../shared/time';
import type { Platform } from '../../../shared/visit';
import type { Run } from '../../analysis/runs';
import { buildDayWeight, type SittingWeight } from '../../analysis/weight';
import { copy } from '../../copy';
import { formatClock, formatDayShort, formatDuration, formatPercent } from '../../format';
import { cn } from '../../lib/cn';
import { RANGE_DAYS } from '../../summarize';
import { PlatformTrail, SignalBadges } from '../platformMarks';
import { RANGE_KINDS, type AppRangeKind } from '../router';
import { SparkStrip } from '../SparkStrip';
import { SittingDetail } from './SittingDetail';
import { SittingsFilterBar, type SignalFilter } from './SittingsFilterBar';

interface SittingsPageProps {
  runsByDate: Map<string, Run[]>;
  anchorDate: string;
  rangeKind: AppRangeKind;
  platform?: Platform;
  windDownMinutes: number;
  pullThresholdMs: number;
  quietMode: boolean;
  onRangeKind: (kind: AppRangeKind) => void;
  onPlatform: (platform?: Platform) => void;
  onDeleteSitting: (ids: string[]) => Promise<void>;
}

const PAGE_SIZE = 30;

function matchesSignal(sitting: SittingWeight, filter: SignalFilter): boolean {
  if (filter === 'pulls') return sitting.isDeepPull;
  if (filter === 'rebounds') return sitting.run.returnedAfterMs !== undefined;
  if (filter === 'hops') return sitting.run.platforms.length > 1;
  if (filter === 'late') return sitting.pastWindDown;
  return true;
}

export function SittingsPage({
  runsByDate,
  anchorDate,
  rangeKind,
  platform,
  windDownMinutes,
  pullThresholdMs,
  quietMode: _quietMode,
  onRangeKind,
  onPlatform,
  onDeleteSitting,
}: SittingsPageProps) {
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

  const counts = useMemo(() => ({
    all: platformSittings.length,
    pulls: platformSittings.filter((s) => s.isDeepPull).length,
    rebounds: platformSittings.filter((s) => s.run.returnedAfterMs !== undefined).length,
    hops: platformSittings.filter((s) => s.run.platforms.length > 1).length,
    late: platformSittings.filter((s) => s.pastWindDown).length,
  }), [platformSittings]);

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
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 border-b pb-4">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-5">
            <h1 className="m-0 font-mono text-3xl font-medium tracking-tight">{formatDuration(totalMs)}</h1>
            <span className="text-sm text-muted-foreground">
              {sittings.length} {sittings.length === 1 ? 'sitting' : 'sittings'}{isFiltered ? ' matching' : ''}
              {watchedTotal + skippedTotal > 0 ? ` — ${formatPercent(skippedTotal / (watchedTotal + skippedTotal))} skips <3s` : ''}
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs" role="group" aria-label="Range">
            {RANGE_KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => onRangeKind(kind)}
                aria-pressed={rangeKind === kind}
                className={cn(
                  'cursor-pointer border-b-2 pb-0.5 transition-colors motion-reduce:transition-none',
                  rangeKind === kind ? 'border-foreground font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                {copy.ranges[kind]}
              </button>
            ))}
          </div>
        </div>
        <SittingsFilterBar signalFilter={signalFilter} counts={counts} platform={platform} onSignalFilter={setSignalFilter} onPlatform={onPlatform} />
      </div>

      {sittings.length === 0 ? (
        <p className="py-8 text-sm text-muted-foreground">No sittings match this filter.</p>
      ) : (
        <div className="flex flex-col">
          <div className="grid grid-cols-[112px_72px_68px_1fr_176px] gap-x-4 px-2.5 pb-2 text-xs text-muted-foreground">
            <span>Window</span>
            <span>App</span>
            <span className="text-right">Active</span>
            <span>Reels &amp; &lt;3s skips</span>
            <span className="text-right">Signals</span>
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
                  <div className="mt-3 flex items-baseline justify-between border-y bg-surface/65 px-2.5 py-1.5 text-xs first:mt-0">
                    <span className="font-mono font-medium text-foreground">{formatDayShort(sitting.run.date)}</span>
                    <span className="font-mono text-muted-foreground">
                      {isFiltered && dayShown < dayFull
                        ? `${formatDuration(dayShown)} matching · ${formatDuration(dayFull)} day total`
                        : formatDuration(dayFull)}
                    </span>
                  </div>
                ) : null}
                <div className="border-b">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? undefined : sitting.run.id)}
                    aria-expanded={expanded}
                    className="grid w-full cursor-pointer grid-cols-[112px_72px_68px_1fr_176px] items-center gap-x-4 px-2.5 py-3 text-left text-sm transition-colors hover:bg-[var(--hover-surface)] motion-reduce:transition-none"
                  >
                    <span className="font-mono text-xs text-muted-foreground">{formatClock(sitting.run.start)}–{formatClock(sitting.run.end)}</span>
                    <PlatformTrail sitting={sitting} iconOnly />
                    <span className={cn('text-right font-mono font-medium', sitting.isDeepPull && 'text-pull-watched')}>{formatDuration(sitting.run.activeMs)}</span>
                    <span className="flex min-w-0 items-center gap-3 overflow-hidden">
                      <SparkStrip sitting={sitting} height={16} />
                      <span className="inline-flex shrink-0 items-center gap-2 font-mono text-xs text-muted-foreground">
                        <span className="text-foreground">{sitting.watchedCount}</span>
                        {sitting.fastSkips > 0 ? <span className="rounded-[2px] bg-surface px-1.5 py-0.5 text-[11px]">{sitting.fastSkips} &lt;3s</span> : null}
                      </span>
                    </span>
                    <span className="flex justify-end">
                      <SignalBadges sitting={sitting} windDownMinutes={windDownMinutes} pullThresholdMs={pullThresholdMs} />
                    </span>
                  </button>
                  {expanded ? (
                    <SittingDetail
                      sitting={sitting}
                      onDelete={async (ids) => {
                        await onDeleteSitting(ids);
                        setExpandedId(undefined);
                      }}
                    />
                  ) : null}
                </div>
              </Fragment>
            );
          })}
          {pages > 1 ? (
            <div className="flex items-center justify-end gap-4 pt-4 font-mono text-xs text-muted-foreground">
              <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)} className="cursor-pointer disabled:opacity-40">← Prev</button>
              <span>{current + 1} / {pages}</span>
              <button type="button" disabled={current >= pages - 1} onClick={() => setPage(current + 1)} className="cursor-pointer disabled:opacity-40">Next →</button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
