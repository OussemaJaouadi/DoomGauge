// The owner's own history as a range, never a target (R13).

import { addDays, localDateKey, localMidnight, type DateRange } from '../../shared/time';
import type { Visit } from '../../shared/visit';

export const BASELINE_DAYS = 28;
export const BASELINE_MIN_DAYS = 7;
export const BASELINE_WINDOWS = 4;

export interface Baseline {
  min: number;
  max: number;
  /** Days or windows that produced a value. */
  samples: number;
  /** The sample values, for a percentile when there are enough (R13). */
  values: number[];
}

export interface Measured {
  value?: number;
  baseline?: Baseline;
}

export const activeTotal: Metric = (visits) => visits.reduce((sum, visit) => sum + visit.activeMs, 0);

export function visitsIn(visits: Visit[], range: DateRange): Visit[] {
  return visits.filter((visit) => {
    const date = localDateKey(visit.startedAt);
    return date >= range.fromDate && date <= range.toDate;
  });
}

export const PERCENTILE_MIN_SAMPLES = 12;

/** Share of samples at or below `value`, 0..100, only with enough samples. */
export function percentileOf(value: number, baseline: Baseline): number | undefined {
  if (baseline.values.length < PERCENTILE_MIN_SAMPLES) {
    return undefined;
  }
  const below = baseline.values.filter((sample) => sample <= value).length;
  return Math.round((below / baseline.values.length) * 100);
}

/** A metric over a set of visits; undefined means "no value for this sample". */
export type Metric = (visits: Visit[]) => number | undefined;

function fromValues(values: number[], minimum: number): Baseline | undefined {
  if (values.length < minimum) {
    return undefined;
  }
  return { min: Math.min(...values), max: Math.max(...values), samples: values.length, values };
}

/**
 * The metric on each of the `days` local days before `today`, counting only visits that started
 * before the same clock time as `cutMs` (ms since local midnight). Days with no visits are passed as
 * an empty list, so a total can count them as zero while a median can return undefined.
 */
export function dayCutBaseline(visits: Visit[], today: string, cutMs: number, metric: Metric, days = BASELINE_DAYS): Baseline | undefined {
  const byDate = new Map<string, Visit[]>();
  for (const visit of visits) {
    const date = localDateKey(visit.startedAt);
    const list = byDate.get(date) ?? [];
    list.push(visit);
    byDate.set(date, list);
  }
  const values: number[] = [];
  for (let back = 1; back <= days; back++) {
    const date = addDays(today, -back);
    const cut = localMidnight(date).getTime() + cutMs;
    const sample = (byDate.get(date) ?? []).filter((visit) => visit.startedAt < cut);
    const value = metric(sample);
    if (value !== undefined) {
      values.push(value);
    }
  }
  return fromValues(values, BASELINE_MIN_DAYS);
}

function groupByDate(visits: Visit[]): Map<string, Visit[]> {
  const byDate = new Map<string, Visit[]>();
  for (const visit of visits) {
    const date = localDateKey(visit.startedAt);
    const list = byDate.get(date);
    if (list) {
      list.push(visit);
    } else {
      byDate.set(date, [visit]);
    }
  }
  return byDate;
}

function collectRange(byDate: Map<string, Visit[]>, fromDate: string, lengthDays: number): Visit[] {
  const sample: Visit[] = [];
  for (let offset = 0; offset < lengthDays; offset++) {
    const list = byDate.get(addDays(fromDate, offset));
    if (list) {
      for (const visit of list) {
        sample.push(visit);
      }
    }
  }
  return sample;
}

/**
 * The metric on each of the `windows` previous non-overlapping windows of `lengthDays` ending the
 * day before `fromDate`.
 */
export function windowBaseline(visits: Visit[], fromDate: string, lengthDays: number, metric: Metric, windows = BASELINE_WINDOWS): Baseline | undefined {
  const byDate = groupByDate(visits);
  const values: number[] = [];
  for (let back = 1; back <= windows; back++) {
    const to = addDays(fromDate, -(back - 1) * lengthDays - 1);
    const from = addDays(to, -(lengthDays - 1));
    const value = metric(collectRange(byDate, from, lengthDays));
    if (value !== undefined) {
      values.push(value);
    }
  }
  return fromValues(values, 1);
}

/** Computes several window baselines in a single bucketed pass so shared derivations run once per window. */
export function windowBaselineBatch<K extends string>(
  visits: Visit[],
  fromDate: string,
  lengthDays: number,
  keys: readonly K[],
  compute: (sample: Visit[]) => Record<K, number | undefined>,
  windows = BASELINE_WINDOWS,
): Record<K, Baseline | undefined> {
  const byDate = groupByDate(visits);
  const buckets = Object.fromEntries(keys.map((key) => [key, [] as number[]])) as Record<K, number[]>;
  for (let back = 1; back <= windows; back++) {
    const to = addDays(fromDate, -(back - 1) * lengthDays - 1);
    const from = addDays(to, -(lengthDays - 1));
    const metrics = compute(collectRange(byDate, from, lengthDays));
    for (const key of keys) {
      const value = metrics[key];
      if (value !== undefined) {
        buckets[key].push(value);
      }
    }
  }
  return Object.fromEntries(keys.map((key) => [key, fromValues(buckets[key], 1)])) as Record<K, Baseline | undefined>;
}

/** Where `value` sits on the baseline bar, 0..1, clamped. A flat baseline puts it in the middle. */
export function position(value: number, baseline: Baseline): number {
  if (baseline.max === baseline.min) {
    return 0.5;
  }
  return Math.min(1, Math.max(0, (value - baseline.min) / (baseline.max - baseline.min)));
}

/** Ms since local midnight for an instant. */
export function msSinceMidnight(instant: number): number {
  return instant - localMidnight(localDateKey(instant)).getTime();
}
