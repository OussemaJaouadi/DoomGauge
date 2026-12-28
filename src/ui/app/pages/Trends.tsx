// Trends view — multi-week Weight Canvas overview. Shows available multi-day patterns
// immediately (no 28-day blank lock) using the same borderless typographic grammar.

import { useMemo } from 'react';

import { addDays, localDateKey } from '../../../shared/time';
import type { Visit } from '../../../shared/visit';
import { buildRuns } from '../../analysis/runs';
import { buildDayWeight } from '../../analysis/weight';
import { edgeDrift, platformShareByWeek, recordedDays, weekSlices, weekdayProfile } from '../../analysis/weeks';
import { formatAxisClock, formatDayShort, formatDuration, formatPercent } from '../../format';
import { Bars, Lines, Shares } from '../charts';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const CLOCK_TICKS = [0, 360, 720, 1080, 1440];

interface TrendsPageProps {
  visits: Visit[];
  anchorDate: string;
  sessionGapMs: number;
  windDownMinutes: number;
}

export function TrendsPage({ visits, anchorDate, sessionGapMs, windDownMinutes }: TrendsPageProps) {
  const stats = useMemo(() => {
    const fromDate = addDays(anchorDate, -89);
    const inWindow = visits.filter((visit) => {
      const date = localDateKey(visit.startedAt);
      return date >= fromDate && date <= anchorDate;
    });
    const recorded = recordedDays(inWindow);
    const firstRecorded = inWindow.length > 0 ? localDateKey(Math.min(...inWindow.map((visit) => visit.startedAt))) : fromDate;
    const spanFrom = firstRecorded > fromDate ? firstRecorded : fromDate;
    const runs = buildRuns(inWindow, sessionGapMs);
    let totalMs = 0;
    let pullsMs = 0;
    let watched = 0;
    let skipped = 0;
    const seenDates = new Set(runs.map((run) => run.date));
    for (const date of seenDates) {
      const day = buildDayWeight(runs, date, windDownMinutes);
      totalMs += day.totalMs;
      pullsMs += day.pullsMs;
      watched += day.watchedCount;
      skipped += day.skippedCount;
    }
    const slices = weekSlices(inWindow, spanFrom, anchorDate);
    return {
      recorded,
      totalMs,
      pullShare: totalMs > 0 ? pullsMs / totalMs : 0,
      skipShare: watched + skipped > 0 ? skipped / (watched + skipped) : 0,
      profile: weekdayProfile(inWindow, spanFrom, anchorDate),
      drift: edgeDrift(inWindow),
      shares: platformShareByWeek(slices),
    };
  }, [visits, anchorDate, sessionGapMs, windDownMinutes]);

  if (stats.recorded === 0) {
    return <p className="py-8 text-sm text-muted-foreground">No multi-day history recorded yet.</p>;
  }

  const every = Math.max(1, Math.ceil(stats.drift.length / 8));

  return (
    <div className="flex flex-col gap-10">
      <section className="grid grid-cols-1 gap-8 border-b pb-6 sm:grid-cols-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Last {Math.min(90, stats.recorded)} recorded days</span>
          <span className="font-mono text-3xl font-medium tracking-tight">{formatDuration(stats.totalMs)}</span>
          <span className="text-xs text-muted-foreground">Average {formatDuration(Math.round(stats.totalMs / stats.recorded))} per active day</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Time inside deep pulls (≥15m)</span>
          <span className="font-mono text-3xl font-medium tracking-tight text-pull-watched">{formatPercent(stats.pullShare)}</span>
          <span className="text-xs text-muted-foreground">Share of total foreground reel time</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Reels skipped under 10s</span>
          <span className="font-mono text-3xl font-medium tracking-tight">{formatPercent(stats.skipShare)}</span>
          <span className="text-xs text-muted-foreground">Hunting vs. settling on a reel</span>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-12 xl:grid-cols-2">
        <section className="flex flex-col gap-3">
          <h2 className="m-0 text-sm font-medium">Weekday rhythm</h2>
          <Bars values={stats.profile} labels={WEEKDAYS} format={formatDuration} area mean />
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="m-0 text-sm font-medium">Platform balance by week</h2>
          {stats.shares.length > 0 ? (
            <Shares weeks={stats.shares.map((week) => ({ label: formatDayShort(week.fromDate), shares: week.shares }))} />
          ) : (
            <p className="text-xs text-muted-foreground">Needs at least 7 days of span for weekly blocks.</p>
          )}
        </section>
      </div>

      {stats.drift.length >= 3 ? (
        <section className="flex flex-col gap-3 border-t pt-8">
          <h2 className="m-0 text-sm font-medium">First &amp; last reel drift</h2>
          <Lines
            series={[
              { name: 'first reel', color: 'var(--pull-watched)', values: stats.drift.map((point) => point.firstMin) },
              { name: 'last reel', color: 'var(--bedtime)', values: stats.drift.map((point) => point.lastMin) },
            ]}
            labels={stats.drift.map((point, index) => (index % every === 0 ? formatDayShort(point.date) : ''))}
            format={formatAxisClock}
            min={0}
            max={1560}
            ticks={CLOCK_TICKS}
            smooth={stats.drift.length >= 14 ? 7 : undefined}
            band={{ from: 0, to: 1, name: 'day span' }}
          />
        </section>
      ) : null}
    </div>
  );
}
