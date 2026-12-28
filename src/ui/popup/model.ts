// Today's derived lines for the popup, each against the owner's last 28 days at this clock time.

import { addDays, localDateKey } from '../../shared/time';
import { PLATFORMS, type Platform, type Visit } from '../../shared/visit';
import { aggregateAnatomy, runAnatomy, type Anatomy } from '../analysis/anatomy';
import { activeTotal, BASELINE_DAYS, BASELINE_MIN_DAYS, dayCutBaseline, msSinceMidnight, visitsIn, type Baseline, type Measured, type Metric } from '../analysis/baseline';
import { attention, mean } from '../analysis/classify';
import { dominantPlatforms, hourVector, hourVectorOn, nightShare, offlineWindows, type OfflineWindow } from '../analysis/nights';
import { buildRuns, endingCounts, gapMedian, longestRun, platformActive, reboundCount, type EndingCounts, type Run } from '../analysis/runs';
import { DEFAULT_SETTINGS, nightWindowOf, type Settings } from '../settings';
import type { PlatformValues } from '../../shared/visit';

export const OFFLINE_NIGHTS = 7;

export interface PlatformToday {
  visits: number;
  activeMs: number;
  attention?: number;
}

export interface PopupModel {
  today: string;
  visits: Visit[];
  runs: Run[];
  cells: (Platform | undefined)[];
  hours: number[];
  active: Measured & { reels: number; platforms: PlatformValues; byPlatform: Record<Platform, PlatformToday> };
  runCount: { count: number; longest?: Run; baseline?: Baseline };
  gap: Measured & { gaps: { from: Run; to: Run; ms: number }[] };
  pace: { first?: number; last?: number; baseline?: Baseline; perRun: { run: Run; anatomy: Anatomy }[] };
  night: Measured;
  endings: { counts: EndingCounts; rebounds: number; baseline?: Baseline };
  offline: { window?: OfflineWindow; baseline?: Baseline; nights: OfflineWindow[] };
  last7Days: number[];
  last7Total: number;
}

function endPaceOf(gap: number): Metric {
  return (visits) => aggregateAnatomy(buildRuns(visits, gap))?.last.pace;
}
function reboundsOf(gap: number): Metric {
  return (visits) => reboundCount(buildRuns(visits, gap));
}

function withBaseline<T extends object>(target: T, baseline: Baseline | undefined): T & { baseline?: Baseline } {
  return baseline === undefined ? target : { ...target, baseline };
}

function measure(all: Visit[], today: string, cutMs: number, todays: Visit[], metric: Metric): Measured {
  const result: Measured = {};
  const value = metric(todays);
  if (value !== undefined) result.value = value;
  const baseline = dayCutBaseline(all, today, cutMs, metric);
  if (baseline !== undefined) result.baseline = baseline;
  return result;
}

export function buildPopupModel(all: Visit[], today: string, now: number, settings: Settings = DEFAULT_SETTINGS): PopupModel {
  const cutMs = msSinceMidnight(now);
  const visits = visitsIn(all, { fromDate: today, toDate: today });
  const gap = settings.sessionGapMs;
  const night = nightWindowOf(settings.nightWindow);
  const runCountOf: Metric = (sample) => buildRuns(sample, gap).length;
  const gapMedianOf: Metric = (sample) => gapMedian(buildRuns(sample, gap));
  const nightShareOf: Metric = (sample) => nightShare(hourVector(sample), night);
  const runs = buildRuns(visits, gap);
  const byPlatform = {} as Record<Platform, PlatformToday>;
  for (const platform of PLATFORMS) {
    const own = visits.filter((visit) => visit.platform === platform);
    const entry: PlatformToday = { visits: own.length, activeMs: own.reduce((sum, visit) => sum + visit.activeMs, 0) };
    const ratio = mean(own.map(attention));
    if (ratio !== undefined) entry.attention = ratio;
    byPlatform[platform] = entry;
  }
  const gaps = runs.flatMap((run, index) => {
    const next = runs[index + 1];
    return run.gapToNextMs === undefined || !next ? [] : [{ from: run, to: next, ms: run.gapToNextMs }];
  });
  const perRun = runs.flatMap((run) => {
    const anatomy = runAnatomy(run);
    return anatomy ? [{ run, anatomy }] : [];
  });
  const aggregate = aggregateAnatomy(runs);
  const pace: PopupModel['pace'] = { perRun };
  if (aggregate) {
    pace.first = aggregate.first.pace;
    pace.last = aggregate.last.pace;
  }
  const paceBaseline = dayCutBaseline(all, today, cutMs, endPaceOf(gap));
  if (paceBaseline) pace.baseline = paceBaseline;

  const nights = offlineWindows(all, addDays(today, -BASELINE_DAYS), today);
  const recent = nights.slice(-OFFLINE_NIGHTS).reverse();
  const offlineValues = nights.slice(0, -1).flatMap((night) => (night.ms === undefined ? [] : [night.ms]));
  const offline: PopupModel['offline'] = { nights: recent };
  const lastNight = nights[nights.length - 1];
  if (lastNight) offline.window = lastNight;
  if (offlineValues.length >= BASELINE_MIN_DAYS) {
    offline.baseline = { min: Math.min(...offlineValues), max: Math.max(...offlineValues), samples: offlineValues.length, values: offlineValues };
  }

  const activeByDate = new Map<string, number>();
  const weekStart = addDays(today, -6);
  for (const visit of all) {
    const date = localDateKey(visit.startedAt);
    if (date >= weekStart && date <= today) {
      activeByDate.set(date, (activeByDate.get(date) ?? 0) + visit.activeMs);
    }
  }
  const last7Days = Array.from({ length: 7 }, (_, back) => activeByDate.get(addDays(today, back - 6)) ?? 0);
  const last7Total = last7Days.reduce((sum, ms) => sum + ms, 0);

  const longest = longestRun(runs);
  return {
    today,
    visits,
    runs,
    cells: dominantPlatforms(visits, today),
    hours: hourVectorOn(visits, today),
    active: { ...measure(all, today, cutMs, visits, activeTotal), reels: visits.length, platforms: platformActive(visits), byPlatform },
    runCount: withBaseline(longest ? { count: runs.length, longest } : { count: runs.length }, dayCutBaseline(all, today, cutMs, runCountOf)),
    gap: { ...measure(all, today, cutMs, visits, gapMedianOf), gaps },
    pace,
    night: measure(all, today, cutMs, visits, nightShareOf),
    endings: withBaseline({ counts: endingCounts(runs), rebounds: reboundCount(runs) }, dayCutBaseline(all, today, cutMs, reboundsOf(gap))),
    offline,
    last7Days,
    last7Total,
  };
}

export function popupRange(today: string): { fromDate: string; toDate: string } {
  return { fromDate: addDays(today, -BASELINE_DAYS), toDate: today };
}

export function todayKey(now: number): string {
  return localDateKey(now);
}
