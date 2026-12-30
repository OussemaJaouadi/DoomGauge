// Runs: visits of any platform chained by short gaps (R12). Pure functions over `Visit[]`.

import { DEFAULT_MIRROR_CONFIG, REBOUND_MS } from '../../shared/mirror';
import { localDateKey } from '../../shared/time';
import { PLATFORMS, type EndCause, type EntryRoute, type Platform, type PlatformValues, type Visit } from '../../shared/visit';
import { classify, median, visitEnd, type VisitClass } from './classify';

/** A visit starting within this of the previous visit's end continues the run. */
export const RUN_GAP_MS = DEFAULT_MIRROR_CONFIG.sessionGapMs;

export interface Hop {
  /** Position in the run as a fraction of wall time, 0..1. */
  at: number;
  from: Platform;
  to: Platform;
}

export interface Run {
  /** Id of the first visit. */
  id: string;
  /** Local day the run started on. */
  date: string;
  start: number;
  end: number;
  wallMs: number;
  activeMs: number;
  visits: Visit[];
  /** Visits per active minute; 0 when nothing was active. */
  pace: number;
  /** Platforms in order of first appearance, consecutive duplicates collapsed. */
  platforms: Platform[];
  hops: Hop[];
  firstPlatform: Platform;
  /** Class of the last visit. */
  ending: VisitClass;
  openNow: boolean;
  /** The next run started within `REBOUND_MS` of this run's end. */
  rebound: boolean;
  /** Gap to the next run on the same local day. */
  gapToNextMs?: number;
  /** When this run started within `REBOUND_MS` after the previous run ended (attached to the returning sitting). */
  returnedAfterMs?: number;
  /** From the first visit, when it carried the referrer category (R20). */
  entry?: EntryRoute;
  /** Reels scrolled past without playing, summed over the run's visits. */
  passes: number;
  /** From the last visit, when it completed with a cause. */
  endCause?: EndCause;
}

function finishRun(visits: Visit[]): Run {
  const first = visits[0]!;
  const last = visits[visits.length - 1]!;
  const start = first.startedAt;
  let end = start;
  for (const v of visits) {
    const ve = visitEnd(v);
    if (ve > end) end = ve;
  }
  const wallMs = end - start;
  const activeMs = visits.reduce((sum, visit) => sum + visit.activeMs, 0);
  const platforms: Platform[] = [];
  const hops: Hop[] = [];
  for (const visit of visits) {
    const previous = platforms[platforms.length - 1];
    if (previous !== visit.platform) {
      if (previous !== undefined) {
        hops.push({ at: wallMs > 0 ? (visit.startedAt - start) / wallMs : 0, from: previous, to: visit.platform });
      }
      platforms.push(visit.platform);
    }
  }
  const run: Run = {
    id: first.id,
    date: localDateKey(start),
    start,
    end,
    wallMs,
    activeMs,
    visits,
    pace: activeMs > 0 ? visits.length / (activeMs / 60_000) : 0,
    platforms,
    hops,
    firstPlatform: first.platform,
    ending: classify(last),
    openNow: last.status === 'open',
    rebound: false,
    passes: visits.reduce((sum, visit) => sum + (visit.passes ?? 0), 0),
  };
  if (first.entry !== undefined) run.entry = first.entry;
  if (last.endCause !== undefined) run.endCause = last.endCause;
  return run;
}

/** Chains visits into runs, oldest first. Rebound and same-day gap are filled against the next run. */
export function buildRuns(visits: Visit[], gapMs = RUN_GAP_MS): Run[] {
  let sorted = true;
  for (let i = 1; i < visits.length; i += 1) {
    const prev = visits[i - 1]!;
    const cur = visits[i]!;
    if (prev.startedAt > cur.startedAt || (prev.startedAt === cur.startedAt && prev.id > cur.id)) {
      sorted = false;
      break;
    }
  }
  const ordered = sorted ? visits : [...visits].sort((a, b) => a.startedAt - b.startedAt || (a.id < b.id ? -1 : 1));
  const runs: Run[] = [];
  let current: Visit[] = [];
  let currentEnd = -Infinity;
  for (const visit of ordered) {
    if (current.length > 0 && visit.startedAt - currentEnd > gapMs) {
      runs.push(finishRun(current));
      current = [];
      currentEnd = -Infinity;
    }
    current.push(visit);
    currentEnd = Math.max(currentEnd, visitEnd(visit));
  }
  if (current.length > 0) {
    runs.push(finishRun(current));
  }
  runs.forEach((run, index) => {
    const next = runs[index + 1];
    if (!next) {
      return;
    }
    const gap = next.start - run.end;
    run.rebound = gap <= REBOUND_MS;
    if (gap > 0 && gap <= REBOUND_MS) {
      next.returnedAfterMs = gap;
    }
    if (next.date === run.date) {
      run.gapToNextMs = gap;
    }
  });
  return runs;
}

/** Median gap between consecutive runs on the same local day. */
export function gapMedian(runs: Run[]): number | undefined {
  return median(runs.flatMap((run) => (run.gapToNextMs === undefined ? [] : [run.gapToNextMs])));
}

export function longestRun(runs: Run[]): Run | undefined {
  return runs.reduce<Run | undefined>((best, run) => (best === undefined || run.activeMs > best.activeMs ? run : best), undefined);
}

export function runsOnDate(runs: Run[], date: string): Run[] {
  return runs.filter((run) => run.date === date);
}

export type EndingCounts = Record<VisitClass, number>;

export function endingCounts(runs: Run[]): EndingCounts {
  const counts: EndingCounts = { open: 0, interrupted: 0, skip: 0, loop: 0, full: 0, skim: 0 };
  for (const run of runs) {
    counts[run.ending] += 1;
  }
  return counts;
}

export function reboundCount(runs: Run[]): number {
  return runs.filter((run) => run.rebound).length;
}

export function firstPlatformCounts(runs: Run[]): PlatformValues {
  const counts: PlatformValues = { youtube: 0, instagram: 0, facebook: 0 };
  for (const run of runs) {
    counts[run.firstPlatform] += 1;
  }
  return counts;
}

/** Active ms per platform across runs, for a donut. */
export function platformActive(visits: Visit[]): PlatformValues {
  const totals: PlatformValues = { youtube: 0, instagram: 0, facebook: 0 };
  for (const visit of visits) {
    totals[visit.platform] += visit.activeMs;
  }
  return totals;
}

export function hasAnyPlatform(values: PlatformValues): boolean {
  return PLATFORMS.some((platform) => values[platform] > 0);
}

export type EntryCounts = Record<EntryRoute | 'unknown', number>;

export function entryCounts(runs: Run[]): EntryCounts {
  const counts: EntryCounts = { feed: 0, link: 0, external: 0, unknown: 0 };
  for (const run of runs) {
    counts[run.entry ?? 'unknown'] += 1;
  }
  return counts;
}

export type EndCauseCounts = Record<EndCause | 'unknown', number>;

export function endCauseCounts(runs: Run[]): EndCauseCounts {
  const counts: EndCauseCounts = { next: 0, ended: 0, closed: 0, left: 0, unknown: 0 };
  for (const run of runs) {
    counts[run.endCause ?? 'unknown'] += 1;
  }
  return counts;
}

export function passesTotal(runs: Run[]): number {
  return runs.reduce((sum, run) => sum + run.passes, 0);
}
