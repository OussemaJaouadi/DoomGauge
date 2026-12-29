// Sittings view — chronological borderless sitting log with 12px Spark-Strip, canonical <3s skips,
// O(n) date grouping, and expandable sitting detail / delete.

import { useEffect, useMemo, useState } from 'react';

import { formatWindDownLabel } from '../../../shared/mirror';
import { addDays, dayCount } from '../../../shared/time';
import { PLATFORMS, type Platform } from '../../../shared/visit';
import type { Run } from '../../analysis/runs';
import { buildDayWeight, minutesPastWindDown, type SittingWeight } from '../../analysis/weight';
import { copy } from '../../copy';
import { formatClock, formatDayShort, formatDuration, formatPercent } from '../../format';
import { cn } from '../../lib/cn';
import { RANGE_DAYS } from '../../summarize';
import { RANGE_KINDS, type AppRangeKind } from '../router';
import { SparkStrip } from '../SparkStrip';
import { sittingPlatformLabel } from '../WeightRibbon';
import { SittingDetail } from './SittingDetail';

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

export function SittingsPage({
  runsByDate,
  anchorDate,
  rangeKind,
  platform,
  windDownMinutes,
  pullThresholdMs,
  quietMode,
  onRangeKind,
  onPlatform,
  onDeleteSitting,
}: SittingsPageProps) {
  const [expandedId, setExpandedId] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(0);

  useEffect(() => {
    setPage(0);
    setExpandedId(undefined);
  }, [anchorDate, rangeKind, platform]);

  const sittings = useMemo(() => {
    const days = RANGE_DAYS[rangeKind];
    const fromDate = addDays(anchorDate, -(days - 1));
    const out: SittingWeight[] = [];
    const totalDays = dayCount(fromDate, anchorDate);
    for (let offset = totalDays - 1; offset >= 0; offset--) {
      const date = addDays(fromDate, offset);
      const day = buildDayWeight(runsByDate, date, windDownMinutes, pullThresholdMs);
      for (let i = day.sittings.length - 1; i >= 0; i--) {
        const sitting = day.sittings[i]!;
        if (!platform || sitting.run.platforms.includes(platform)) out.push(sitting);
      }
    }
    return out;
  }, [runsByDate, anchorDate, rangeKind, platform, windDownMinutes, pullThresholdMs]);

  const totalMs = sittings.reduce((sum, s) => sum + s.run.activeMs, 0);
  const watchedTotal = sittings.reduce((sum, s) => sum + s.watchedCount, 0);
  const skippedTotal = sittings.reduce((sum, s) => sum + s.fastSkips, 0);
  const pages = Math.max(1, Math.ceil(sittings.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const visible = sittings.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);
  const windDownLabel = formatWindDownLabel(windDownMinutes);

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b pb-4">
        <div className="flex flex-wrap items-baseline gap-5">
          <h1 className="m-0 font-mono text-3xl font-medium tracking-tight">{formatDuration(totalMs)}</h1>
          <span className="text-sm text-muted-foreground">
            {sittings.length} {sittings.length === 1 ? 'sitting' : 'sittings'}
            {watchedTotal + skippedTotal > 0 ? ` — ${formatPercent(skippedTotal / (watchedTotal + skippedTotal))} fast skips <3s` : ''}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-6 text-xs">
          <div className="flex items-center gap-3" role="group" aria-label="Range">
            {RANGE_KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => onRangeKind(kind)}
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
              onClick={() => onPlatform(undefined)}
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
                onClick={() => onPlatform(entry)}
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
          <div className="grid grid-cols-[82px_118px_108px_68px_1fr_114px] gap-x-4 pb-2 text-xs text-muted-foreground">
            <span>Day</span>
            <span>Window</span>
            <span>Platform</span>
            <span className="text-right">Active</span>
            <span>Sequence &amp; skips &lt;3s</span>
            <span className="text-right">Signal</span>
          </div>
          {visible.map((sitting) => {
            const expanded = expandedId === sitting.run.id;
            const spill = sitting.pastWindDown ? minutesPastWindDown(sitting.run.date, sitting.run.end, windDownMinutes) : 0;
            return (
              <div key={sitting.run.id} className="border-t">
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? undefined : sitting.run.id)}
                  aria-expanded={expanded}
                  className="grid w-full cursor-pointer grid-cols-[82px_118px_108px_68px_1fr_114px] items-center gap-x-4 py-3 text-left text-sm transition-colors hover:bg-[var(--hover-surface)] motion-reduce:transition-none"
                >
                  <span className="font-mono text-xs text-muted-foreground">{formatDayShort(sitting.run.date)}</span>
                  <span className="font-mono text-xs">{formatClock(sitting.run.start)}–{formatClock(sitting.run.end)}</span>
                  <span className="truncate text-xs text-muted-foreground">{sittingPlatformLabel(sitting)}</span>
                  <span className={cn('text-right font-mono font-medium', sitting.isDeepPull && 'text-pull-watched')}>{formatDuration(sitting.run.activeMs)}</span>
                  <span className="flex items-center gap-3 overflow-hidden">
                    <SparkStrip sitting={sitting} height={12} />
                    {!quietMode ? <span className="truncate font-mono text-xs text-muted-foreground">{sitting.watchedCount} settled · {sitting.fastSkips} &lt;3s</span> : null}
                  </span>
                  <span className="text-right font-mono text-xs">
                    {spill > 0 ? <span className="text-bedtime">+{spill}m past {windDownLabel}</span>
                      : sitting.run.rebound ? <span className="text-muted-foreground">rebound ≤15m</span>
                        : sitting.isDeepPull ? <span className="text-pull-watched">deep pull</span>
                          : <span className="text-muted-foreground">break</span>}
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
