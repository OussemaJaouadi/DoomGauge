// Sittings view — chronological borderless sitting log with range & platform filters and
// inline expandable reel-by-reel sequence (zero modals, zero card borders).

import { useMemo, useState } from 'react';

import { addDays, dayCount } from '../../../shared/time';
import { PLATFORMS, type Platform } from '../../../shared/visit';
import { classify, completion } from '../../analysis/classify';
import type { Run } from '../../analysis/runs';
import { buildDayWeight, HUNT_SKIP_MS, minutesPastWindDown, type SittingWeight } from '../../analysis/weight';
import { copy } from '../../copy';
import { formatClock, formatDayShort, formatDuration, formatMinutes, formatPercent, formatTimes } from '../../format';
import { cn } from '../../lib/cn';
import { RANGE_DAYS } from '../../summarize';
import { RANGE_KINDS, type AppRangeKind } from '../router';
import { sittingPlatformLabel } from '../WeightRibbon';

interface SittingsPageProps {
  allRuns: Run[];
  anchorDate: string;
  rangeKind: AppRangeKind;
  platform?: Platform;
  windDownMinutes: number;
  onRangeKind: (kind: AppRangeKind) => void;
  onPlatform: (platform?: Platform) => void;
}

const PAGE_SIZE = 30;

export function SittingsPage({ allRuns, anchorDate, rangeKind, platform, windDownMinutes, onRangeKind, onPlatform }: SittingsPageProps) {
  const [expandedId, setExpandedId] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(0);

  const sittings = useMemo(() => {
    const days = RANGE_DAYS[rangeKind];
    const fromDate = addDays(anchorDate, -(days - 1));
    const out: SittingWeight[] = [];
    const totalDays = dayCount(fromDate, anchorDate);
    for (let offset = totalDays - 1; offset >= 0; offset--) {
      const date = addDays(fromDate, offset);
      const day = buildDayWeight(allRuns, date, windDownMinutes);
      for (let i = day.sittings.length - 1; i >= 0; i--) {
        const sitting = day.sittings[i]!;
        if (!platform || sitting.run.platforms.includes(platform)) {
          out.push(sitting);
        }
      }
    }
    return out;
  }, [allRuns, anchorDate, rangeKind, platform, windDownMinutes]);

  const totalMs = sittings.reduce((sum, sitting) => sum + sitting.run.activeMs, 0);
  const watchedTotal = sittings.reduce((sum, sitting) => sum + sitting.watchedCount, 0);
  const skippedTotal = sittings.reduce((sum, sitting) => sum + sitting.skippedCount, 0);
  const pages = Math.max(1, Math.ceil(sittings.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const visible = sittings.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);
  const windDownLabel = formatMinutes(windDownMinutes);

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b pb-4">
        <div className="flex flex-wrap items-baseline gap-5">
          <h1 className="m-0 font-mono text-3xl font-medium tracking-tight">{formatDuration(totalMs)}</h1>
          <span className="text-sm text-muted-foreground">
            {sittings.length} {sittings.length === 1 ? 'sitting' : 'sittings'}
            {watchedTotal + skippedTotal > 0 ? ` — ${formatPercent(skippedTotal / (watchedTotal + skippedTotal))} skipped under 10s` : ''}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-6 text-xs">
          <div className="flex items-center gap-3" role="group" aria-label="Range">
            {RANGE_KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => { setPage(0); onRangeKind(kind); }}
                aria-pressed={rangeKind === kind}
                className={cn(
                  'cursor-pointer border-b-2 pb-0.5 transition-colors motion-reduce:transition-none',
                  rangeKind === kind ? 'border-foreground text-foreground font-medium' : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                {copy.ranges[kind]}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3" role="group" aria-label="Platform">
            <button
              type="button"
              onClick={() => { setPage(0); onPlatform(undefined); }}
              aria-pressed={platform === undefined}
              className={cn(
                'cursor-pointer border-b-2 pb-0.5 transition-colors motion-reduce:transition-none',
                platform === undefined ? 'border-foreground text-foreground font-medium' : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              All
            </button>
            {PLATFORMS.map((entry) => (
              <button
                key={entry}
                type="button"
                onClick={() => { setPage(0); onPlatform(entry); }}
                aria-pressed={platform === entry}
                className={cn(
                  'cursor-pointer border-b-2 pb-0.5 transition-colors motion-reduce:transition-none',
                  platform === entry ? 'border-foreground text-foreground font-medium' : 'border-transparent text-muted-foreground hover:text-foreground',
                )}
              >
                {copy.platforms[entry]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {sittings.length === 0 ? (
        <p className="py-8 text-sm text-muted-foreground">No sittings recorded in this window.</p>
      ) : (
        <div className="flex flex-col">
          <div className="grid grid-cols-[88px_120px_96px_72px_1fr_110px] gap-x-4 pb-2 text-xs text-muted-foreground">
            <span>Day</span>
            <span>Window</span>
            <span>Platform</span>
            <span className="text-right">Active</span>
            <span>Watched vs. skipped &lt;10s</span>
            <span className="text-right">Signal</span>
          </div>
          {visible.map((sitting) => {
            const expanded = expandedId === sitting.run.id;
            const watchedShare = sitting.run.activeMs > 0 ? sitting.watchedMs / sitting.run.activeMs : 0;
            const spill = sitting.pastWindDown ? minutesPastWindDown(sitting.run.date, sitting.run.end, windDownMinutes) : 0;
            return (
              <div key={sitting.run.id} className="border-t">
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? undefined : sitting.run.id)}
                  aria-expanded={expanded}
                  className="grid w-full cursor-pointer grid-cols-[88px_120px_96px_72px_1fr_110px] items-center gap-x-4 py-3 text-left text-sm transition-colors hover:bg-[var(--hover-surface)] motion-reduce:transition-none"
                >
                  <span className="font-mono text-xs text-muted-foreground">{formatDayShort(sitting.run.date)}</span>
                  <span className="font-mono text-xs">{formatClock(sitting.run.start)}–{formatClock(sitting.run.end)}</span>
                  <span className="truncate text-xs text-muted-foreground">{sittingPlatformLabel(sitting)}</span>
                  <span className={cn('text-right font-mono font-medium', sitting.isDeepPull && 'text-pull-watched')}>{formatDuration(sitting.run.activeMs)}</span>
                  <span className="flex items-center gap-3">
                    <span className={cn('relative flex h-2 w-28 flex-none overflow-hidden', sitting.isDeepPull ? 'bg-pull-skipped' : 'bg-skipped')}>
                      <span className={cn('block h-full', sitting.isDeepPull ? 'bg-pull-watched' : 'bg-watched')} style={{ width: `${Math.round(watchedShare * 100)}%` }} />
                    </span>
                    <span className="font-mono text-xs text-muted-foreground">{sitting.watchedCount} watched / {sitting.skippedCount} skipped</span>
                  </span>
                  <span className="text-right font-mono text-xs">
                    {spill > 0 ? (
                      <span className="text-bedtime">+{spill}m past {windDownLabel}</span>
                    ) : sitting.run.rebound ? (
                      <span className="text-muted-foreground">returned ≤15m</span>
                    ) : sitting.isDeepPull ? (
                      <span className="text-pull-watched">deep pull</span>
                    ) : (
                      <span className="text-muted-foreground">break</span>
                    )}
                  </span>
                </button>
                {expanded ? (
                  <div className="border-t border-dashed py-3 pl-6">
                    <div className="flex flex-col gap-1.5 font-mono text-xs">
                      {sitting.run.visits.slice(0, 60).map((visit, idx) => {
                        const ratio = completion(visit);
                        const skipped = visit.activeMs < HUNT_SKIP_MS;
                        return (
                          <div key={visit.id} className="grid grid-cols-[36px_72px_88px_1fr_64px_64px_76px] items-center gap-x-3 text-muted-foreground">
                            <span>#{idx + 1}</span>
                            <span>{formatClock(visit.startedAt)}</span>
                            <span className="font-sans">{copy.platforms[visit.platform]}</span>
                            <span className="truncate">{visit.reelId ?? '—'}</span>
                            <span className={cn('text-right', !skipped && 'text-foreground')}>{formatDuration(visit.activeMs)}</span>
                            <span className="text-right">{ratio === undefined ? '—' : formatTimes(ratio)}</span>
                            <span className="text-right">{skipped ? 'skip <10s' : copy.classes[classify(visit)]}</span>
                          </div>
                        );
                      })}
                      {sitting.run.visits.length > 60 ? (
                        <span className="pt-1 text-muted-foreground">…and {sitting.run.visits.length - 60} more reels in this sitting</span>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
          {pages > 1 ? (
            <div className="flex items-center justify-end gap-4 border-t pt-4 font-mono text-xs text-muted-foreground">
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
