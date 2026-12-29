// Personal rolling baselines, circadian median anchor, living ruler, and uptime-witnessed coverage.
// Pure functions over local Visit[] / Run[] / UptimeWindow[]; zero fixed moral benchmarks.

import type { UptimeWindow } from '../../shared/messages';
import { EARLY_MORNING_CUTOFF_MIN, REBOUND_MS } from '../../shared/mirror';
import { addDays, localDateKey, localMidnight, splitByLocalHour } from '../../shared/time';
import { median, percentile } from './classify';
import type { Run } from './runs';
import { groupRunsByDate } from './weight';

export interface WeekdayBaseline {
  sampleDays: number;
  medianTotalMs: number;
  /** 24-hour median active ms for the same weekday, for the 6% ghost silhouette behind the 24h ribbon. */
  hourMedians: number[];
}

export interface CircadianAnchor {
  sampleDays: number;
  /** Unwrapped minute-of-day (0..29*60, where 00:00..05:00 -> 24:00..29:00). */
  medianLastMin: number;
  /** Today's last reel minus your own 14-day median in whole minutes (positive = later than usual). */
  driftMin?: number;
}

export interface WitnessedCoverage {
  gaps: number;
  /** Mean share (0..1) of inter-day quiet windows where the browser was open. */
  meanWitnessed: number;
}

/** Unwraps an epoch timestamp into minutes since `date`'s midnight (treating 00:00..05:00 as 24:00..29:00). */
export function unwrappedMinuteOfDay(date: string, ts: number): number {
  const midnight = localMidnight(date).getTime();
  const mins = (ts - midnight) / 60_000;
  if (mins >= 0 && mins < EARLY_MORNING_CUTOFF_MIN) {
    return mins + 24 * 60;
  }
  return mins;
}

/** Rolling same-weekday median shape over up to 8 prior matching weekdays (excludes `anchorDate`). */
export function buildWeekdayBaseline(runsOrMap: Run[] | Map<string, Run[]>, anchorDate: string): WeekdayBaseline | undefined {
  const targetDow = localMidnight(anchorDate).getDay();
  const byDate = runsOrMap instanceof Map ? runsOrMap : groupRunsByDate(runsOrMap);
  const matchingDates: string[] = [];
  for (let week = 1; week <= 8; week++) {
    const candidate = addDays(anchorDate, -7 * week);
    if (localMidnight(candidate).getDay() === targetDow && (byDate.get(candidate)?.length ?? 0) > 0) {
      matchingDates.push(candidate);
    }
  }
  if (matchingDates.length < 3) {
    return undefined;
  }
  const totals: number[] = [];
  const byHour: number[][] = Array.from({ length: 24 }, () => []);
  for (const date of matchingDates) {
    const dayRuns = byDate.get(date) ?? [];
    let dayTotal = 0;
    const hourTotals = new Array<number>(24).fill(0);
    for (const run of dayRuns) {
      dayTotal += run.activeMs;
      for (const visit of run.visits) {
        for (const span of visit.spans) {
          for (const slice of splitByLocalHour(visit.startedAt + span.from, visit.startedAt + span.to)) {
            if (slice.date === date) {
              hourTotals[slice.hour] = (hourTotals[slice.hour] ?? 0) + slice.ms;
            }
          }
        }
      }
    }
    totals.push(dayTotal);
    for (let h = 0; h < 24; h++) {
      byHour[h]!.push(hourTotals[h]!);
    }
  }
  return {
    sampleDays: matchingDates.length,
    medianTotalMs: median(totals) ?? 0,
    hourMedians: byHour.map((values) => median(values) ?? 0),
  };
}

/** Rolling 14-day personal median of your last reel of the day (excludes `anchorDate`). */
export function personalCircadianAnchor(
  runsOrMap: Run[] | Map<string, Run[]>,
  anchorDate: string,
  todayLastEnd?: number,
): CircadianAnchor | undefined {
  const byDate = runsOrMap instanceof Map ? runsOrMap : groupRunsByDate(runsOrMap);
  const mins: number[] = [];
  for (let offset = 1; offset <= 14; offset++) {
    const date = addDays(anchorDate, -offset);
    const dayRuns = byDate.get(date);
    if (!dayRuns || dayRuns.length === 0) continue;
    let latest = -Infinity;
    for (const run of dayRuns) {
      const m = unwrappedMinuteOfDay(date, run.end);
      if (m > latest) latest = m;
    }
    if (Number.isFinite(latest)) mins.push(latest);
  }
  if (mins.length < 4) {
    return undefined;
  }
  const medianLastMin = Math.round(median(mins)!);
  const anchor: CircadianAnchor = { sampleDays: mins.length, medianLastMin };
  if (todayLastEnd !== undefined) {
    anchor.driftMin = Math.round(unwrappedMinuteOfDay(anchorDate, todayLastEnd) - medianLastMin);
  }
  return anchor;
}

/** Personal p75 sitting length from rolling history (>=10 sittings required). */
export function personalSittingThreshold(runs: Run[]): number | undefined {
  if (runs.length < 10) return undefined;
  const p75 = percentile(runs.map((r) => r.activeMs), 0.75);
  return p75 !== undefined ? Math.max(5 * 60_000, Math.round(p75)) : undefined;
}

/** Share of quiet gaps between consecutive sittings (>15m) during which the browser was actually open. */
export function witnessedQuietCoverage(runs: Run[], uptime: UptimeWindow[]): WitnessedCoverage | undefined {
  if (runs.length < 2 || uptime.length === 0) return undefined;
  const sorted = [...uptime].sort((a, b) => a.from - b.from);
  let gaps = 0;
  let sumRatio = 0;
  let wIdx = 0;
  for (let i = 0; i < runs.length - 1; i++) {
    const a = runs[i]!;
    const b = runs[i + 1]!;
    const span = b.start - a.end;
    if (span < REBOUND_MS || (localDateKey(a.start) === localDateKey(b.start) && span < 2 * REBOUND_MS)) {
      continue;
    }
    while (wIdx < sorted.length && sorted[wIdx]!.to <= a.end) wIdx += 1;
    let overlap = 0;
    for (let j = wIdx; j < sorted.length && sorted[j]!.from < b.start; j += 1) {
      const start = Math.max(a.end, sorted[j]!.from);
      const end = Math.min(b.start, sorted[j]!.to);
      if (end > start) overlap += end - start;
    }
    gaps += 1;
    sumRatio += Math.min(1, overlap / span);
  }
  return gaps > 0 ? { gaps, meanWitnessed: sumRatio / gaps } : undefined;
}
