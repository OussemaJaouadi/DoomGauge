// Trends view — multi-week Weight Canvas overview with witnessed browser coverage,
// personal circadian anchor, day marker context, and one-click `pattern-brief.md` export.

import { useMemo, useState } from 'react';

import type { UptimeWindow } from '../../../shared/messages';
import type { DayMarkers, MirrorConfig } from '../../../shared/mirror';
import { addDays, localDateKey } from '../../../shared/time';
import type { Visit } from '../../../shared/visit';
import { personalCircadianAnchor, personalSittingThreshold, witnessedQuietCoverage } from '../../analysis/baselines';
import { buildRuns } from '../../analysis/runs';
import { buildDayWeight, groupRunsByDate } from '../../analysis/weight';
import { edgeDrift, platformShareByWeek, recordedDays, weekSlices, weekdayProfile } from '../../analysis/weeks';
import { buildPatternBrief, downloadMarkdown } from '../../exportBrief';
import { formatAxisClock, formatDayShort, formatDuration, formatPercent } from '../../format';
import { Bars, Lines, Shares } from '../charts';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const CLOCK_TICKS = [0, 360, 720, 1080, 1440];

interface TrendsPageProps {
  visits: Visit[];
  uptime: UptimeWindow[];
  markers: DayMarkers;
  anchorDate: string;
  config: MirrorConfig;
  pullThresholdMs: number;
}

export function TrendsPage({ visits, uptime, markers, anchorDate, config, pullThresholdMs }: TrendsPageProps) {
  const [copied, setCopied] = useState(false);

  const stats = useMemo(() => {
    const fromDate = addDays(anchorDate, -89);
    const inWindow = visits.filter((visit) => {
      const date = localDateKey(visit.startedAt);
      return date >= fromDate && date <= anchorDate;
    });
    const recorded = recordedDays(inWindow);
    const firstRecorded = inWindow.length > 0 ? localDateKey(Math.min(...inWindow.map((visit) => visit.startedAt))) : fromDate;
    const spanFrom = firstRecorded > fromDate ? firstRecorded : fromDate;
    const runs = buildRuns(inWindow, config.sessionGapMs);
    const byDate = groupRunsByDate(runs);
    let totalMs = 0;
    let pullsMs = 0;
    let watched = 0;
    let fastSkips = 0;
    let rebounds15 = 0;
    let hops = 0;
    for (const date of byDate.keys()) {
      const day = buildDayWeight(byDate, date, config.windDownMinutes, pullThresholdMs);
      totalMs += day.totalMs;
      pullsMs += day.pullsMs;
      watched += day.watchedCount;
      fastSkips += day.fastSkips;
      rebounds15 += day.returns15;
      hops += day.hopsTotal;
    }
    const slices = weekSlices(inWindow, spanFrom, anchorDate);
    const markedCount = Object.keys(markers).filter((d) => d >= fromDate && d <= anchorDate).length;
    return {
      recorded,
      totalMs,
      pullShare: totalMs > 0 ? pullsMs / totalMs : 0,
      skipShare: watched + fastSkips > 0 ? fastSkips / (watched + fastSkips) : 0,
      rebounds15,
      hops,
      markedCount,
      profile: weekdayProfile(inWindow, spanFrom, anchorDate),
      drift: edgeDrift(inWindow),
      shares: platformShareByWeek(slices),
      circadian: personalCircadianAnchor(runs, anchorDate),
      p75: personalSittingThreshold(runs),
      coverage: witnessedQuietCoverage(runs, uptime),
    };
  }, [visits, uptime, markers, anchorDate, config, pullThresholdMs]);

  if (stats.recorded === 0) {
    return <p className="py-8 text-sm text-muted-foreground">No multi-day history recorded yet.</p>;
  }

  const every = Math.max(1, Math.ceil(stats.drift.length / 8));
  const pullMin = Math.round(pullThresholdMs / 60_000);

  const copyBrief = async () => {
    const md = buildPatternBrief(visits, uptime, markers, anchorDate, config, 14);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      downloadMarkdown(md, `doomgauge-brief-${anchorDate}.md`);
    }
  };

  const downloadBrief = () => {
    const md = buildPatternBrief(visits, uptime, markers, anchorDate, config, 14);
    downloadMarkdown(md, `doomgauge-brief-${anchorDate}.md`);
  };

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-5 border-b pb-6">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-3">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">{stats.recorded} active days (90d window)</span>
            <span className="font-mono text-3xl font-medium tracking-tight">{formatDuration(stats.totalMs)}</span>
            <span className="text-xs text-muted-foreground">
              Avg {formatDuration(Math.round(stats.totalMs / stats.recorded))}/active day
              {stats.markedCount > 0 ? ` · ${stats.markedCount} marked` : ''}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Inside deep pulls (≥{pullMin}m)</span>
            <span className="font-mono text-3xl font-medium tracking-tight text-pull-watched">{formatPercent(stats.pullShare)}</span>
            <span className="text-xs text-muted-foreground">
              {stats.p75 ? `75% of sittings under ${formatDuration(stats.p75)}` : 'Share of foreground reel time'}
              {stats.hops > 0 ? ` · ${stats.hops} app hops` : ''}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Fast skips (&lt;3s)</span>
            <span className="font-mono text-3xl font-medium tracking-tight">{formatPercent(stats.skipShare)}</span>
            <span className="text-xs text-muted-foreground">
              {stats.rebounds15} rebounds ≤15m
              {stats.coverage ? ` · browser open ${formatPercent(stats.coverage.meanWitnessed)} of quiet gaps` : ''}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 text-xs text-muted-foreground">
          <span className="font-mono">
            {stats.circadian
              ? `14d median last reel: ${formatAxisClock(stats.circadian.medianLastMin % 1440)}`
              : 'Collect 4+ active days for personal sleep-edge median.'}
          </span>
          <div className="flex items-center gap-5 font-mono">
            <button type="button" onClick={() => void copyBrief()} className="cursor-pointer border-b border-foreground pb-0.5 text-foreground">
              {copied ? 'Copied 14d brief' : 'Copy 14d pattern-brief.md'}
            </button>
            <button type="button" onClick={downloadBrief} className="cursor-pointer border-b border-transparent pb-0.5 hover:border-foreground hover:text-foreground">
              Download .md
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-12 xl:grid-cols-2">
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="m-0 text-sm font-medium">Weekday rhythm</h2>
            <span className="text-xs text-muted-foreground">Calendar mean (includes quiet days)</span>
          </div>
          <Bars values={stats.profile} labels={WEEKDAYS} format={formatDuration} mean durationAxis />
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
