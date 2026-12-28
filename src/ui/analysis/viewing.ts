// How visits are watched (R18): duration and completion distributions, quick-skip statistics.

import { PLATFORMS, zeroValues, type PlatformValues, type Visit } from '../../shared/visit';
import { classify, completion, mean, median } from './classify';

export const DURATION_BOUNDS_MS = [3_000, 10_000, 30_000, 60_000, 120_000];
export const DURATION_LABELS = ['<3s', '3–10s', '10–30s', '30–60s', '1–2m', '2m+'];
export const COMPLETION_BOUNDS = [0.25, 0.5, 0.9, 1];
export const COMPLETION_LABELS = ['<0.25', '0.25–0.5', '0.5–0.9', '0.9–1', 'loop'];

export interface Viewing {
  /** Visit counts per duration bucket, split by platform. */
  durations: PlatformValues[];
  /** Visit counts per completion bucket, split by platform; visits without a video length are in `unknownCompletion`. */
  completions: PlatformValues[];
  unknownCompletion: number;
  quickSkips: number;
  completed: number;
  /** Over completed visits. */
  medianActiveMs?: number;
  meanActiveMs?: number;
  /** Shape 2 facts (R20); undefined when no visit carries them. */
  backCount: number;
  maxRate?: number;
  /** Visits played above 1×. */
  fastVisits: number;
  /** Muted active ms over active ms, among visits that carry a rate (shape 2). */
  mutedShare?: number;
}

function bucket(value: number, bounds: number[], strict = true): number {
  const index = bounds.findIndex((bound) => (strict ? value < bound : value <= bound));
  return index === -1 ? bounds.length : index;
}

export function viewing(visits: Visit[]): Viewing {
  const durations = DURATION_LABELS.map(() => zeroValues());
  const completions = COMPLETION_LABELS.map(() => zeroValues());
  let unknownCompletion = 0;
  let quickSkips = 0;
  let backCount = 0;
  let maxRate: number | undefined;
  let fastVisits = 0;
  let shape2Active = 0;
  let mutedMs = 0;
  const completedActive: number[] = [];
  for (const visit of visits) {
    if (visit.back) backCount += 1;
    if (visit.rate !== undefined) {
      maxRate = Math.max(maxRate ?? 0, visit.rate);
      if (visit.rate > 1) fastVisits += 1;
      shape2Active += visit.activeMs;
      mutedMs += visit.mutedMs ?? 0;
    }
    durations[bucket(visit.activeMs, DURATION_BOUNDS_MS)]![visit.platform] += 1;
    const ratio = completion(visit);
    if (ratio === undefined) {
      unknownCompletion += 1;
    } else {
      completions[bucket(ratio, COMPLETION_BOUNDS, false)]![visit.platform] += 1;
    }
    if (classify(visit) === 'skip') {
      quickSkips += 1;
    }
    if (visit.status === 'completed') {
      completedActive.push(visit.activeMs);
    }
  }
  const result: Viewing = { durations, completions, unknownCompletion, quickSkips, completed: completedActive.length, backCount, fastVisits };
  if (maxRate !== undefined) result.maxRate = maxRate;
  if (shape2Active > 0) result.mutedShare = mutedMs / shape2Active;
  const med = median(completedActive);
  const avg = mean(completedActive);
  if (med !== undefined) result.medianActiveMs = med;
  if (avg !== undefined) result.meanActiveMs = avg;
  return result;
}

export function bucketTotal(values: PlatformValues): number {
  return PLATFORMS.reduce((sum, platform) => sum + values[platform], 0);
}
