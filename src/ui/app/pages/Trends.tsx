// Patterns view — Behavioral BI replacing generic bar/stacked defaults:
// 1. Escape-Velocity Survival Curve, 2. 7x24 Vulnerability Matrix, 3. 3-Node Gateway->Sink Flow,
// 4. Next-Day Late-Night Tax Strip, plus First/Last Reel Circadian Drift and 14-day Pattern Brief.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type { UptimeWindow } from '../../../shared/messages';
import type { DayMarkers, MirrorConfig } from '../../../shared/mirror';
import { addDays, localDateKey } from '../../../shared/time';
import type { Visit } from '../../../shared/visit';
import { personalCircadianAnchor } from '../../analysis/baselines';
import { buildNextDayTax, buildPlatformFlow, buildSurvivalCurve, buildVulnerabilityMatrix } from '../../analysis/patterns';
import { buildRuns, type Run } from '../../analysis/runs';
import { edgeDrift, recordedDays } from '../../analysis/weeks';
import { buildDayWeight, groupRunsByDate, type DayWeight } from '../../analysis/weight';
import { buildPatternBrief, downloadMarkdown } from '../../exportBrief';
import { formatAxisClock, formatDayShort, formatDuration, formatMinutes, formatPercent } from '../../format';
import { SurvivalChart, VulnerabilityMatrixChart } from '../biCharts';
import { NextDayTaxChart, PlatformFlowChart } from '../biFlowCharts';
import { Lines } from '../charts';

const CLOCK_TICKS = [0, 360, 720, 1080, 1440];

function ChartCard({ title, meta, center, children }: { title: string; meta: string; center?: boolean; children: ReactNode }) {
  return (
    <section className="flex flex-col overflow-hidden rounded-[12px] border bg-background">
      <div className="flex items-center justify-between border-b bg-accent/25 px-4 py-2.5">
        <h2 className="m-0 text-xs font-medium text-foreground">{title}</h2>
        <span className="text-xs tabular-nums text-muted-foreground">{meta}</span>
      </div>
      <div className={center ? 'flex flex-1 flex-col justify-center p-4' : 'p-4'}>{children}</div>
    </section>
  );
}

interface TrendsPageProps {
  visits: Visit[];
  runs?: Run[];
  runsByDate?: Map<string, Run[]>;
  uptime: UptimeWindow[];
  markers: DayMarkers;
  anchorDate: string;
  config: MirrorConfig;
  pullThresholdMs: number;
}

export function TrendsPage({ visits, runs: prebuiltRuns, runsByDate: prebuiltByDate, uptime, markers, anchorDate, config, pullThresholdMs }: TrendsPageProps) {
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => { if (copyTimer.current) clearTimeout(copyTimer.current); }, []);

  const stats = useMemo(() => {
    const fromDate = addDays(anchorDate, -89);
    const inWindow = visits.filter((visit) => {
      const date = localDateKey(visit.startedAt);
      return date >= fromDate && date <= anchorDate;
    });
    const recorded = recordedDays(inWindow);
    const runs = prebuiltRuns ?? buildRuns(inWindow, config.sessionGapMs);
    const byDate = prebuiltByDate ?? groupRunsByDate(runs);
    const dayWeights = new Map<string, DayWeight>();
    let totalMs = 0;
    let pullsMs = 0;
    let watched = 0;
    let fastSkips = 0;
    let rebounds15 = 0;
    for (const date of byDate.keys()) {
      const day = buildDayWeight(byDate, date, config.windDownMinutes, pullThresholdMs);
      dayWeights.set(date, day);
      totalMs += day.totalMs;
      pullsMs += day.pullsMs;
      watched += day.watchedCount;
      fastSkips += day.fastSkips;
      rebounds15 += day.returns15;
    }
    return {
      recorded,
      totalMs,
      pullShare: totalMs > 0 ? pullsMs / totalMs : 0,
      skipShare: watched + fastSkips > 0 ? fastSkips / (watched + fastSkips) : 0,
      rebounds15,
      survival: buildSurvivalCurve(runs, pullThresholdMs),
      matrix: buildVulnerabilityMatrix(runs, config.windDownMinutes, pullThresholdMs, dayWeights),
      flow: buildPlatformFlow(runs, pullThresholdMs),
      tax: buildNextDayTax(byDate, config.windDownMinutes, pullThresholdMs, dayWeights),
      drift: edgeDrift(inWindow),
      circadian: personalCircadianAnchor(byDate, anchorDate),
    };
  }, [visits, prebuiltRuns, prebuiltByDate, anchorDate, config, pullThresholdMs]);

  if (stats.recorded === 0) {
    return <p className="py-8 text-sm text-muted-foreground">No multi-day history recorded yet.</p>;
  }

  const every = Math.max(1, Math.ceil(stats.drift.length / 8));
  const pullMin = Math.round(pullThresholdMs / 60_000);

  const copyBrief = async () => {
    const md = buildPatternBrief(visits, uptime, markers, anchorDate, config, 14, pullThresholdMs);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      downloadMarkdown(md, `doomgauge-brief-${anchorDate}.md`);
    }
  };

  const downloadBrief = () => {
    const md = buildPatternBrief(visits, uptime, markers, anchorDate, config, 14, pullThresholdMs);
    downloadMarkdown(md, `doomgauge-brief-${anchorDate}.md`);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* ReUI ruled 4-cell KPI strip + crisp brief action cluster */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="m-0 text-xs font-medium tabular-nums text-muted-foreground">
            Last 90 days{stats.circadian ? ` · typical last reel ${formatMinutes(stats.circadian.medianLastMin)}` : ''}
          </h1>
          <div className="inline-flex items-center overflow-hidden rounded-md border bg-background text-xs">
            <button
              type="button"
              onClick={() => void copyBrief()}
              className="h-7 min-w-[104px] cursor-pointer px-3 font-medium text-foreground transition-colors hover:bg-accent motion-reduce:transition-none"
            >
              {copied ? '✓ Copied' : 'Copy summary'}
            </button>
            <button
              type="button"
              onClick={downloadBrief}
              className="h-7 cursor-pointer border-l px-2.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground motion-reduce:transition-none"
              title="Download 14-day pattern-brief.md"
            >
              .md
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 divide-y rounded-[12px] border bg-background sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="flex flex-col gap-1 px-4 py-3.5">
            <span className="text-xs text-muted-foreground">{stats.recorded} active days</span>
            <span className="font-sans text-2xl font-semibold tracking-[-0.025em] tabular-nums sm:text-3xl">{formatDuration(stats.totalMs)}</span>
          </div>
          <div className="flex flex-col gap-1 px-4 py-3.5">
            <span className="text-xs text-muted-foreground">Long sittings (≥{pullMin}m)</span>
            <span className="font-sans text-2xl font-semibold tracking-[-0.025em] tabular-nums text-pull-watched sm:text-3xl">{formatPercent(stats.pullShare)}</span>
          </div>
          <div className="flex flex-col gap-1 px-4 py-3.5">
            <span className="text-xs text-muted-foreground">Skipped (&lt;3s)</span>
            <span className="font-sans text-2xl font-semibold tracking-[-0.025em] tabular-nums sm:text-3xl">{formatPercent(stats.skipShare)}</span>
          </div>
          <div className="flex flex-col gap-1 px-4 py-3.5">
            <span className="text-xs text-muted-foreground">Returns ≤15m</span>
            <span className="font-sans text-2xl font-semibold tracking-[-0.025em] tabular-nums sm:text-3xl">{stats.rebounds15}</span>
          </div>
        </div>
      </section>

      {/* 2x2 Behavioral BI Instrument Cards */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ChartCard title="How long sittings last" meta={stats.survival.kneeMin !== undefined ? `drop-off ~${stats.survival.kneeMin}m` : `${stats.survival.totalRuns} sittings`}>
          <SurvivalChart curve={stats.survival} />
        </ChartCard>
        <ChartCard title="When sittings happen" meta="day × hour">
          <VulnerabilityMatrixChart matrix={stats.matrix} />
        </ChartCard>
        <ChartCard title="Where sittings start & stay" meta={`${stats.flow.totalHops} switches`}>
          <PlatformFlowChart flow={stats.flow} trackedPlatforms={config.platforms} />
        </ChartCard>
        <ChartCard title="Day after late reels" meta={`${stats.tax.calm.length + stats.tax.late.length} paired days`} center>
          <NextDayTaxChart tax={stats.tax} />
        </ChartCard>
      </div>

      {stats.drift.length >= 3 ? (
        <ChartCard title="First & last reel times" meta={`${stats.drift.length} days`}>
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
        </ChartCard>
      ) : null}
    </div>
  );
}
