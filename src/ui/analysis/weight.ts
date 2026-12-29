// Weight Canvas v3 day & week rollups over SittingWeight: breaks vs. deep pulls, stutter
// rebounds (<=5m / <=15m), recovery stretch, and O(n) date grouping.

import { DEEP_PULL_MS, minutesPastWindDown } from '../../shared/mirror';
import { addDays } from '../../shared/time';
import { REBOUND_MS, type Run } from './runs';
import { measureSitting, type SittingWeight } from './sittingWeight';

export const STUTTER_TIGHT_MS = 5 * 60_000;

export interface DayWeight {
  date: string;
  sittings: SittingWeight[];
  totalMs: number;
  breaksCount: number;
  breaksMs: number;
  pullsCount: number;
  pullsMs: number;
  pullShare: number;
  watchedCount: number;
  fastSkips: number;
  fullCount: number;
  loopCount: number;
  fastSkipShare: number;
  longestBlur: number;
  passesTotal: number;
  hopsTotal: number;
  mutedShare: number;
  returns5: number;
  returns15: number;
  closedRebounds: number;
  longestGapMs: number;
  lastReelEnd?: number;
  pastWindDownMs: number;
  longestPull?: SittingWeight;
}

/** O(n) grouping of runs by local start date so multi-day pages never scan linearly per date. */
export function groupRunsByDate(runs: Run[]): Map<string, Run[]> {
  const byDate = new Map<string, Run[]>();
  for (const run of runs) {
    const list = byDate.get(run.date);
    if (list) list.push(run);
    else byDate.set(run.date, [run]);
  }
  return byDate;
}

export function buildDayWeight(
  runsOrMap: Run[] | Map<string, Run[]>,
  date: string,
  windDownMinutes: number,
  pullThresholdMs = DEEP_PULL_MS,
): DayWeight {
  const dayRuns = runsOrMap instanceof Map ? (runsOrMap.get(date) ?? []) : runsOrMap.filter((r) => r.date === date);
  const sittings = dayRuns.map((run) => measureSitting(run, windDownMinutes, pullThresholdMs));
  let totalMs = 0;
  let breaksCount = 0;
  let breaksMs = 0;
  let pullsCount = 0;
  let pullsMs = 0;
  let watchedCount = 0;
  let fastSkips = 0;
  let fullCount = 0;
  let loopCount = 0;
  let longestBlur = 0;
  let passesTotal = 0;
  let hopsTotal = 0;
  let mutedMs = 0;
  let returns5 = 0;
  let returns15 = 0;
  let closedRebounds = 0;
  let longestGapMs = 0;
  let pastWindDownMs = 0;
  let longestPull: SittingWeight | undefined;
  let lastReelEnd: number | undefined;

  for (const sitting of sittings) {
    const { run } = sitting;
    totalMs += run.activeMs;
    watchedCount += sitting.watchedCount;
    fastSkips += sitting.fastSkips;
    fullCount += sitting.fullCount;
    loopCount += sitting.loopCount;
    if (sitting.longestBlur > longestBlur) longestBlur = sitting.longestBlur;
    passesTotal += run.passes;
    hopsTotal += run.hops.length;
    mutedMs += sitting.mutedShare * run.activeMs;
    pastWindDownMs += sitting.pastWindDownMs;
    if (sitting.isDeepPull) {
      pullsCount += 1;
      pullsMs += run.activeMs;
      if (!longestPull || run.activeMs > longestPull.run.activeMs) longestPull = sitting;
    } else {
      breaksCount += 1;
      breaksMs += run.activeMs;
    }
    if (run.rebound) {
      returns15 += 1;
      if (run.gapToNextMs !== undefined && run.gapToNextMs <= STUTTER_TIGHT_MS) returns5 += 1;
      if (run.endCause === 'closed') closedRebounds += 1;
    }
    if (run.gapToNextMs !== undefined && run.gapToNextMs > longestGapMs) longestGapMs = run.gapToNextMs;
    if (lastReelEnd === undefined || run.end > lastReelEnd) lastReelEnd = run.end;
  }

  const visitsTotal = watchedCount + fastSkips;
  const result: DayWeight = {
    date,
    sittings,
    totalMs,
    breaksCount,
    breaksMs,
    pullsCount,
    pullsMs,
    pullShare: totalMs > 0 ? pullsMs / totalMs : 0,
    watchedCount,
    fastSkips,
    fullCount,
    loopCount,
    fastSkipShare: visitsTotal > 0 ? fastSkips / visitsTotal : 0,
    longestBlur,
    passesTotal,
    hopsTotal,
    mutedShare: totalMs > 0 ? mutedMs / totalMs : 0,
    returns5,
    returns15,
    closedRebounds,
    longestGapMs,
    pastWindDownMs,
  };
  if (lastReelEnd !== undefined) result.lastReelEnd = lastReelEnd;
  if (longestPull) result.longestPull = longestPull;
  return result;
}

export function buildWeekWeights(
  runsOrMap: Run[] | Map<string, Run[]>,
  anchorDate: string,
  windDownMinutes: number,
  pullThresholdMs = DEEP_PULL_MS,
): DayWeight[] {
  const byDate = runsOrMap instanceof Map ? runsOrMap : groupRunsByDate(runsOrMap);
  return Array.from({ length: 7 }, (_, index) =>
    buildDayWeight(byDate, addDays(anchorDate, index - 6), windDownMinutes, pullThresholdMs),
  );
}

export { DEEP_PULL_MS, REBOUND_MS, minutesPastWindDown, type SittingWeight };
