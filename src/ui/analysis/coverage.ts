// Coverage from uptime windows (R21): did the browser witness an interval at all?

import type { UptimeWindow } from '../../shared/messages';
import type { OfflineWindow } from './nights';

export const COVERED_SHARE = 0.95;
export const WITNESSED_SHARE = 0.5;

/** Share of `[from, to]` inside uptime windows; 1 for an empty interval. */
export function coveredFraction(windows: UptimeWindow[], from: number, to: number): number {
  if (to <= from) {
    return 1;
  }
  let covered = 0;
  for (const window of windows) {
    const start = Math.max(from, window.from);
    const end = Math.min(to, window.to);
    if (end > start) {
      covered += end - start;
    }
  }
  return Math.min(1, covered / (to - from));
}

export function isCovered(windows: UptimeWindow[], from: number, to: number): boolean {
  return coveredFraction(windows, from, to) >= COVERED_SHARE;
}

/** Marks each night with the share of its gap the browser was open for. */
export function witnessNights(nights: OfflineWindow[], windows: UptimeWindow[]): OfflineWindow[] {
  return nights.map((night) => {
    if (night.ms === undefined || !night.last || !night.first) {
      return night;
    }
    return { ...night, witnessed: coveredFraction(windows, night.last.lastEnd, night.first.firstStart) };
  });
}
