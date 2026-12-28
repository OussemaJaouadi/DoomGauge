// Pure arithmetic between a visit and the per-day rollups it contributes to.
// Subtracting the previous revision and adding the new one keeps rollups exact.

import { splitByLocalHour, localDateKey } from '../shared/time';
import { isQuickSkip, type DayRollup, type Platform, type Visit } from '../shared/visit';

export interface RollupDelta {
  date: string;
  platform: Platform;
  visits: number;
  completed: number;
  quickSkips: number;
  activeMs: number;
  hourMs: number[];
}

export type RollupKey = [date: string, platform: Platform];

export function rollupKey(date: string, platform: Platform): RollupKey {
  return [date, platform];
}

function emptyDelta(date: string, platform: Platform): RollupDelta {
  return { date, platform, visits: 0, completed: 0, quickSkips: 0, activeMs: 0, hourMs: new Array<number>(24).fill(0) };
}

/** What `visit` adds to each local day it touches. Counts go to the start day; time follows the spans. */
export function contributions(visit: Visit): RollupDelta[] {
  const byDate = new Map<string, RollupDelta>();
  const deltaFor = (date: string) => {
    let delta = byDate.get(date);
    if (!delta) {
      delta = emptyDelta(date, visit.platform);
      byDate.set(date, delta);
    }
    return delta;
  };

  const startDay = deltaFor(localDateKey(visit.startedAt));
  startDay.visits = 1;
  startDay.completed = visit.status === 'completed' ? 1 : 0;
  startDay.quickSkips = isQuickSkip(visit) ? 1 : 0;

  for (const span of visit.spans) {
    const slices = splitByLocalHour(visit.startedAt + span.from, visit.startedAt + span.to);
    for (const slice of slices) {
      const delta = deltaFor(slice.date);
      delta.activeMs += slice.ms;
      delta.hourMs[slice.hour]! += slice.ms;
    }
  }
  return [...byDate.values()];
}

/** Returns a new rollup with `delta` added (`sign` 1) or removed (`sign` -1). */
export function applyDelta(target: DayRollup, delta: RollupDelta, sign: 1 | -1): DayRollup {
  return {
    date: target.date,
    platform: target.platform,
    visits: target.visits + sign * delta.visits,
    completed: target.completed + sign * delta.completed,
    quickSkips: target.quickSkips + sign * delta.quickSkips,
    activeMs: target.activeMs + sign * delta.activeMs,
    hourMs: target.hourMs.map((ms, hour) => ms + sign * delta.hourMs[hour]!),
  };
}
