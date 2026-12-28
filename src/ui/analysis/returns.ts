// Returns at three horizons with coverage, and repeat visits (R17).

import type { UptimeWindow } from '../../shared/messages';
import type { Visit } from '../../shared/visit';
import { isCovered } from './coverage';
import type { Run } from './runs';

export const RETURN_HORIZONS_MS = [5 * 60_000, 15 * 60_000, 30 * 60_000] as const;

export interface ReturnCount {
  horizonMs: number;
  /** Runs in the range whose follow-up window has fully elapsed. */
  covered: number;
  origins: number;
  /** Observed returns among covered origins. */
  returns: number;
  /** Only when every origin is covered. */
  share?: number;
}

/**
 * `origins` are the runs of the range; `allRuns` may extend past it so late targets count.
 * A return is the next run starting within the horizon of this run's end. With uptime windows,
 * a follow-up window the browser did not witness is not covered (R21).
 */
export function returnCounts(origins: Run[], allRuns: Run[], now: number, uptime?: UptimeWindow[]): ReturnCount[] {
  const starts = allRuns.map((run) => run.start).sort((a, b) => a - b);
  const nextStartAfter = (instant: number): number | undefined => {
    let low = 0;
    let high = starts.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (starts[mid]! <= instant) low = mid + 1;
      else high = mid;
    }
    return starts[low];
  };
  return RETURN_HORIZONS_MS.map((horizonMs) => {
    let covered = 0;
    let returns = 0;
    for (const run of origins) {
      if (now < run.end + horizonMs) {
        continue;
      }
      if (uptime !== undefined && !isCovered(uptime, run.end, run.end + horizonMs)) {
        continue;
      }
      covered += 1;
      const next = nextStartAfter(run.end);
      if (next !== undefined && next - run.end <= horizonMs) {
        returns += 1;
      }
    }
    const count: ReturnCount = { horizonMs, covered, origins: origins.length, returns };
    if (covered === origins.length && origins.length > 0) {
      count.share = returns / origins.length;
    }
    return count;
  });
}

export interface Repeats {
  /** Visit ids that repeat an earlier visit of the same platform and reel id in the range. */
  ids: Set<string>;
  count: number;
  /** Distinct reels that were revisited. */
  reels: number;
}

export function repeats(visits: Visit[]): Repeats {
  const seen = new Set<string>();
  const revisited = new Set<string>();
  const ids = new Set<string>();
  const ordered = [...visits].sort((a, b) => a.startedAt - b.startedAt);
  for (const visit of ordered) {
    if (visit.reelId === undefined) {
      continue;
    }
    const key = `${visit.platform}|${visit.reelId}`;
    if (seen.has(key)) {
      ids.add(visit.id);
      revisited.add(key);
    } else {
      seen.add(key);
    }
  }
  return { ids, count: ids.size, reels: revisited.size };
}
