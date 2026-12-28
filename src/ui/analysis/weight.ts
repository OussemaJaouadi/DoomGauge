// Weight Canvas domain metrics: breaks vs. deep pulls (>=15m), watched vs. skipped (<10s),
// 15m bounce-backs, and wind-down spillover past the user's personal cutoff.

import { addDays, localMidnight } from '../../shared/time';
import { REBOUND_MS, runsOnDate, type Run } from './runs';

/** Continuous sitting length that marks a deep pull rather than a short break. */
export const DEEP_PULL_MS = 15 * 60_000;
/** Reel playback shorter than this counts as skipped / hunting rather than watched. */
export const HUNT_SKIP_MS = 10_000;
const EARLY_MORNING_CUTOFF_MIN = 5 * 60;

export interface SittingWeight {
  run: Run;
  isDeepPull: boolean;
  watchedCount: number;
  skippedCount: number;
  watchedMs: number;
  skippedMs: number;
  /** Active ms occurring past the wind-down cutoff (or early morning before 05:00). */
  pastWindDownMs: number;
  pastWindDown: boolean;
  /** Fraction (0..1) inside the sitting where wind-down began; undefined if wholly before or after. */
  windDownCutFraction?: number;
}

export interface DayWeight {
  date: string;
  sittings: SittingWeight[];
  totalMs: number;
  breaksCount: number;
  breaksMs: number;
  pullsCount: number;
  pullsMs: number;
  /** Share of totalMs spent inside deep pulls (>=15m), 0..1. */
  pullShare: number;
  watchedCount: number;
  skippedCount: number;
  /** Share of visits skipped under 10s, 0..1. */
  skipShare: number;
  returns15: number;
  lastReelEnd?: number;
  pastWindDownMs: number;
  longestPull?: SittingWeight;
}

function overlapMs(start: number, end: number, winStart: number, winEnd: number): number {
  const from = Math.max(start, winStart);
  const to = Math.min(end, winEnd);
  return to > from ? to - from : 0;
}

function measureSitting(run: Run, windDownMinutes: number): SittingWeight {
  const midnight = localMidnight(run.date).getTime();
  const earlyEnd = midnight + EARLY_MORNING_CUTOFF_MIN * 60_000;
  const lateStart = midnight + windDownMinutes * 60_000;
  const nextEarlyEnd = midnight + (24 * 60 + EARLY_MORNING_CUTOFF_MIN) * 60_000;

  let watchedCount = 0;
  let skippedCount = 0;
  let watchedMs = 0;
  let skippedMs = 0;
  let pastWindDownMs = 0;

  for (const visit of run.visits) {
    if (visit.activeMs < HUNT_SKIP_MS) {
      skippedCount += 1;
      skippedMs += visit.activeMs;
    } else {
      watchedCount += 1;
      watchedMs += visit.activeMs;
    }
    for (const span of visit.spans) {
      const from = visit.startedAt + span.from;
      const to = visit.startedAt + span.to;
      pastWindDownMs += overlapMs(from, to, midnight, earlyEnd);
      pastWindDownMs += overlapMs(from, to, lateStart, nextEarlyEnd);
    }
  }

  let windDownCutFraction: number | undefined;
  if (run.start < lateStart && run.end > lateStart && run.wallMs > 0) {
    windDownCutFraction = (lateStart - run.start) / run.wallMs;
  }

  const result: SittingWeight = {
    run,
    isDeepPull: run.activeMs >= DEEP_PULL_MS,
    watchedCount,
    skippedCount,
    watchedMs,
    skippedMs,
    pastWindDownMs,
    pastWindDown: pastWindDownMs > 0,
  };
  if (windDownCutFraction !== undefined) {
    result.windDownCutFraction = windDownCutFraction;
  }
  return result;
}

export function buildDayWeight(allRuns: Run[], date: string, windDownMinutes: number): DayWeight {
  const dayRuns = runsOnDate(allRuns, date);
  const sittings = dayRuns.map((run) => measureSitting(run, windDownMinutes));
  let totalMs = 0;
  let breaksCount = 0;
  let breaksMs = 0;
  let pullsCount = 0;
  let pullsMs = 0;
  let watchedCount = 0;
  let skippedCount = 0;
  let pastWindDownMs = 0;
  let returns15 = 0;
  let longestPull: SittingWeight | undefined;
  let lastReelEnd: number | undefined;

  for (let index = 0; index < sittings.length; index++) {
    const sitting = sittings[index]!;
    totalMs += sitting.run.activeMs;
    watchedCount += sitting.watchedCount;
    skippedCount += sitting.skippedCount;
    pastWindDownMs += sitting.pastWindDownMs;
    if (sitting.isDeepPull) {
      pullsCount += 1;
      pullsMs += sitting.run.activeMs;
      if (!longestPull || sitting.run.activeMs > longestPull.run.activeMs) {
        longestPull = sitting;
      }
    } else {
      breaksCount += 1;
      breaksMs += sitting.run.activeMs;
    }
    if (sitting.run.rebound) {
      returns15 += 1;
    }
    if (lastReelEnd === undefined || sitting.run.end > lastReelEnd) {
      lastReelEnd = sitting.run.end;
    }
  }

  const visitsTotal = watchedCount + skippedCount;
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
    skippedCount,
    skipShare: visitsTotal > 0 ? skippedCount / visitsTotal : 0,
    returns15,
    pastWindDownMs,
  };
  if (lastReelEnd !== undefined) {
    result.lastReelEnd = lastReelEnd;
  }
  if (longestPull) {
    result.longestPull = longestPull;
  }
  return result;
}

/** Seven consecutive days ending on `anchorDate`, oldest first. */
export function buildWeekWeights(allRuns: Run[], anchorDate: string, windDownMinutes: number): DayWeight[] {
  return Array.from({ length: 7 }, (_, index) =>
    buildDayWeight(allRuns, addDays(anchorDate, index - 6), windDownMinutes),
  );
}

/** Past-wind-down spillover in whole minutes for a day's last reel timestamp, if past cutoff. */
export function minutesPastWindDown(date: string, lastReelEnd: number, windDownMinutes: number): number {
  const midnight = localMidnight(date).getTime();
  const cutoff = midnight + windDownMinutes * 60_000;
  if (lastReelEnd > cutoff) {
    return Math.max(1, Math.round((lastReelEnd - cutoff) / 60_000));
  }
  const earlyEnd = midnight + EARLY_MORNING_CUTOFF_MIN * 60_000;
  if (lastReelEnd < earlyEnd) {
    return Math.max(1, Math.round((lastReelEnd - midnight + (24 * 60 - windDownMinutes) * 60_000) / 60_000));
  }
  return 0;
}

export { REBOUND_MS };
