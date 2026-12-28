// Everything the review page draws, computed once from raw visits (R12, R13, R15).

import { addDays, dayCount, localDateKey } from '../../shared/time';
import { PLATFORMS, type Visit } from '../../shared/visit';
import { aggregateAnatomy, hopPositionCounts, type AggregateAnatomy } from '../analysis/anatomy';
import { applyRules, type FilterRule } from '../analysis/filters';
import { recurrence, type Recurrence } from '../analysis/recurrence';
import { repeats, returnCounts, type Repeats, type ReturnCount } from '../analysis/returns';
import { viewing, type Viewing } from '../analysis/viewing';
import { activeTotal, visitsIn, windowBaselineBatch, type Baseline, type Measured, type Metric } from '../analysis/baseline';
import { median, percentile } from '../analysis/classify';
import { witnessNights } from '../analysis/coverage';
import { MAX_QUERY_DAYS, type UptimeWindow } from '../../shared/messages';
import { DEFAULT_SETTINGS, nightWindowOf, type Settings } from '../settings';
import { concentration, hourVector, nightShare, offlineWindows, type Concentration, type OfflineWindow } from '../analysis/nights';
import {
  buildRuns,
  endCauseCounts,
  endingCounts,
  entryCounts,
  firstPlatformCounts,
  gapMedian,
  longestRun,
  passesTotal,
  platformActive,
  reboundCount,
  runsOnDate,
  type EndCauseCounts,
  type EndingCounts,
  type EntryCounts,
  type Run,
} from '../analysis/runs';
import {
  WEEKS_MIN_DAYS,
  doseLag,
  edgeDrift,
  platformShareByWeek,
  recordedDays,
  weekShapes,
  weekSimilarities,
  weekSlices,
  weekdayProfile,
  weeklyEdges,
  type DosePoint,
  type EdgePoint,
  type WeekEdge,
} from '../analysis/weeks';
import { zeroValues, type DateRange, type PlatformValues } from '../summarize';

export const BASELINE_WINDOWS = 4;
/** Short ranges get enough windows for a percentile (R13); long ranges stay within MAX_QUERY_DAYS. */
export function baselineWindows(lengthDays: number): number {
  return lengthDays <= 7 ? 12 : lengthDays <= 30 ? 6 : 3;
}
/** Upper bounds of the run-length buckets; the last bucket is open. */
export const RUN_LENGTH_BUCKETS_MS = [180_000, 600_000, 1_200_000, 1_800_000, 2_700_000];
export const RUN_LENGTH_LABELS = ['<3m', '3–10m', '10–20m', '20–30m', '30–45m', '45m+'];

export interface DayRunRow {
  date: string;
  runs: Run[];
  visits: number;
  activeMs: number;
  platforms: PlatformValues;
  first?: number;
  last?: number;
  longest?: Run;
}

export interface WeeksModel {
  recorded: number;
  enough: boolean;
  profile: number[];
  similarities: (number | undefined)[];
  drift: EdgePoint[];
  shares: { fromDate: string; shares: PlatformValues }[];
  dose: DosePoint[];
  weekly: WeekEdge[];
  shapes: { fromDate: string; hours: number[] }[];
}

export interface ReviewModel {
  range: DateRange;
  lengthDays: number;
  visits: Visit[];
  /** Filtered visits of the extended range: the range plus its baseline windows. */
  history: Visit[];
  runs: Run[];
  active: Measured;
  runCount: Measured;
  gap: Measured;
  gaps: number[];
  runLength: { p50?: number; p90?: number; longest?: Run; baseline?: Baseline };
  night: Measured;
  platformTotals: PlatformValues;
  histogram: PlatformValues[];
  days: DayRunRow[];
  anatomy?: AggregateAnatomy;
  hops: [number, number, number];
  endings: EndingCounts;
  rebounds: number;
  starts: PlatformValues;
  nights: OfflineWindow[];
  offlineMedian?: number;
  hours: number[];
  concentration?: Concentration;
  weeks: WeeksModel;
  interrupted: number;
  rules: FilterRule[];
  settings: Settings;
  returns: ReturnCount[];
  repeats: Repeats;
  viewing: Viewing;
  recurrence?: Recurrence;
  entries: EntryCounts;
  endCauses: EndCauseCounts;
  passes: number;
}

export { activeTotal, visitsIn, type Measured };

/** The metrics that depend on the session gap or the night window (R22). */
export function metricsFor(settings: Settings): { runCountOf: Metric; gapMedianOf: Metric; runLengthMedianOf: Metric; nightShareOf: Metric } {
  const gap = settings.sessionGapMs;
  const night = nightWindowOf(settings.nightWindow);
  return {
    runCountOf: (visits) => buildRuns(visits, gap).length,
    gapMedianOf: (visits) => gapMedian(buildRuns(visits, gap)),
    runLengthMedianOf: (visits) => median(buildRuns(visits, gap).map((run) => run.activeMs)),
    nightShareOf: (visits) => nightShare(hourVector(visits), night),
  };
}

/**
 * The range plus previous baseline windows of the same length (clamped to `MAX_QUERY_DAYS`),
 * and one day after it (never past `today`) so late return targets are visible.
 */
export function extendedRange(range: DateRange, today = range.toDate, windows = baselineWindows(dayCount(range.fromDate, range.toDate))): DateRange {
  const length = dayCount(range.fromDate, range.toDate);
  const after = addDays(range.toDate, 1);
  const toDate = after > today ? today : after;
  const wanted = addDays(range.fromDate, -length * windows);
  const earliest = addDays(toDate, -(MAX_QUERY_DAYS - 1));
  return { fromDate: wanted < earliest ? earliest : wanted, toDate };
}

function bucketIndex(activeMs: number): number {
  const index = RUN_LENGTH_BUCKETS_MS.findIndex((bound) => activeMs < bound);
  return index === -1 ? RUN_LENGTH_BUCKETS_MS.length : index;
}

function dayRows(runs: Run[], range: DateRange): DayRunRow[] {
  const rows: DayRunRow[] = [];
  const count = Math.max(0, dayCount(range.fromDate, range.toDate));
  for (let offset = 0; offset < count; offset++) {
    const date = addDays(range.fromDate, offset);
    const dayRuns = runsOnDate(runs, date);
    const visits = dayRuns.flatMap((run) => run.visits);
    const row: DayRunRow = {
      date,
      runs: dayRuns,
      visits: visits.length,
      activeMs: visits.reduce((sum, visit) => sum + visit.activeMs, 0),
      platforms: platformActive(visits),
    };
    if (dayRuns.length > 0) {
      row.first = Math.min(...dayRuns.map((run) => run.start));
      row.last = Math.max(...dayRuns.map((run) => run.end));
      row.longest = longestRun(dayRuns);
    }
    rows.push(row);
  }
  return rows;
}

function packMeasured(value: number | undefined, baseline: Baseline | undefined): Measured {
  const result: Measured = {};
  if (value !== undefined) {
    result.value = value;
  }
  if (baseline !== undefined) {
    result.baseline = baseline;
  }
  return result;
}

const BASELINE_KEYS = ['active', 'runCount', 'gap', 'runLength', 'night'] as const;

export function buildReviewModel(
  unfiltered: Visit[],
  range: DateRange,
  rules: FilterRule[] = [],
  now = Date.now(),
  settings: Settings = DEFAULT_SETTINGS,
  uptime: UptimeWindow[] = [],
): ReviewModel {
  const lengthDays = dayCount(range.fromDate, range.toDate);
  const allVisits = applyRules(unfiltered, rules);
  const visits = visitsIn(allVisits, range);
  const gap = settings.sessionGapMs;
  const night = nightWindowOf(settings.nightWindow);
  const runs = buildRuns(visits, gap);
  const baselines = windowBaselineBatch(
    allVisits,
    range.fromDate,
    lengthDays,
    BASELINE_KEYS,
    (sample) => {
      const sampleRuns = buildRuns(sample, gap);
      return {
        active: activeTotal(sample),
        runCount: sampleRuns.length,
        gap: gapMedian(sampleRuns),
        runLength: median(sampleRuns.map((run) => run.activeMs)),
        night: nightShare(hourVector(sample), night),
      };
    },
    baselineWindows(lengthDays),
  );
  const histogram: PlatformValues[] = Array.from({ length: RUN_LENGTH_LABELS.length }, () => zeroValues());
  for (const run of runs) {
    const bucket = histogram[bucketIndex(run.activeMs)]!;
    const active = platformActive(run.visits);
    for (const platform of PLATFORMS) {
      bucket[platform] += active[platform];
    }
  }
  const lengths = runs.map((run) => run.activeMs);
  const runLength: ReviewModel['runLength'] = {};
  const p50 = median(lengths);
  const p90 = percentile(lengths, 0.9);
  const longest = longestRun(runs);
  if (p50 !== undefined) runLength.p50 = p50;
  if (p90 !== undefined) runLength.p90 = p90;
  if (longest !== undefined) runLength.longest = longest;
  if (baselines.runLength !== undefined) runLength.baseline = baselines.runLength;

  const rawNights = offlineWindows(allVisits, addDays(range.fromDate, -1), range.toDate);
  const nights = uptime.length > 0 ? witnessNights(rawNights, uptime) : rawNights;
  const offlineMedian = median(nights.flatMap((nightRow) => (nightRow.ms === undefined ? [] : [nightRow.ms])));
  const hours = hourVector(visits);
  const extended = extendedRange(range);
  const firstRecorded = allVisits.length > 0 ? localDateKey(Math.min(...allVisits.map((visit) => visit.startedAt))) : extended.fromDate;
  const weekFrom = firstRecorded > extended.fromDate ? firstRecorded : extended.fromDate;
  const slices = weekSlices(allVisits, weekFrom, range.toDate);
  const recorded = recordedDays(allVisits);
  const drift = edgeDrift(allVisits);

  const model: ReviewModel = {
    range,
    lengthDays,
    visits,
    history: allVisits,
    runs,
    active: packMeasured(activeTotal(visits), baselines.active),
    runCount: packMeasured(runs.length, baselines.runCount),
    gap: packMeasured(gapMedian(runs), baselines.gap),
    gaps: runs.flatMap((run) => (run.gapToNextMs === undefined ? [] : [run.gapToNextMs])),
    runLength,
    night: packMeasured(nightShare(hours, night), baselines.night),
    platformTotals: platformActive(visits),
    histogram,
    days: dayRows(runs, range),
    hops: hopPositionCounts(runs),
    endings: endingCounts(runs),
    rebounds: reboundCount(runs),
    starts: firstPlatformCounts(runs),
    nights,
    hours,
    weeks: {
      recorded,
      enough: recorded >= WEEKS_MIN_DAYS,
      profile: weekdayProfile(allVisits, weekFrom, range.toDate),
      similarities: weekSimilarities(slices),
      drift,
      shares: platformShareByWeek(slices),
      dose: doseLag(allVisits),
      weekly: weeklyEdges(drift, slices),
      shapes: weekShapes(slices),
    },
    interrupted: visits.filter((visit) => visit.status === 'interrupted').length,
    rules,
    settings,
    returns: returnCounts(runs, buildRuns(allVisits, gap), now, uptime.length > 0 ? uptime : undefined),
    repeats: repeats(visits),
    viewing: viewing(visits),
    entries: entryCounts(runs),
    endCauses: endCauseCounts(runs),
    passes: passesTotal(runs),
  };
  const slots = recurrence(runs);
  if (slots !== undefined) model.recurrence = slots;
  const anatomy = aggregateAnatomy(runs);
  if (anatomy !== undefined) model.anatomy = anatomy;
  if (offlineMedian !== undefined) model.offlineMedian = offlineMedian;
  const density = concentration(hours);
  if (density !== undefined) model.concentration = density;
  return model;
}
