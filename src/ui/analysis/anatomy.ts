// How a run evolves: its first third against its last third by wall time (R12).

import type { Visit } from '../../shared/visit';
import { attention, classify, completion, mean } from './classify';
import type { Run } from './runs';

/** Runs shorter than this have no meaningful thirds. */
export const ANATOMY_MIN_MS = 180_000;

export interface ThirdStats {
  /** Visits per active minute. */
  pace: number;
  /** Mean completion over visits with a known video length; undefined when none. */
  completion?: number;
  /** Share of visits that were quick skips. */
  skipShare: number;
  attention: number;
}

export interface Anatomy {
  first: ThirdStats;
  last: ThirdStats;
}

function thirdStats(visits: Visit[]): ThirdStats | undefined {
  if (visits.length === 0) {
    return undefined;
  }
  const activeMs = visits.reduce((sum, visit) => sum + visit.activeMs, 0);
  const ratios = visits.flatMap((visit) => {
    const ratio = completion(visit);
    return ratio === undefined ? [] : [ratio];
  });
  const stats: ThirdStats = {
    pace: activeMs > 0 ? visits.length / (activeMs / 60_000) : 0,
    skipShare: visits.filter((visit) => classify(visit) === 'skip').length / visits.length,
    attention: mean(visits.map(attention)) ?? 0,
  };
  const meanCompletion = mean(ratios);
  if (meanCompletion !== undefined) {
    stats.completion = meanCompletion;
  }
  return stats;
}

/** Undefined for runs too short to split, or with an empty third. */
export function runAnatomy(run: Run): Anatomy | undefined {
  if (run.wallMs < ANATOMY_MIN_MS) {
    return undefined;
  }
  const third = run.wallMs / 3;
  const first = thirdStats(run.visits.filter((visit) => visit.startedAt < run.start + third));
  const last = thirdStats(run.visits.filter((visit) => visit.startedAt >= run.end - third));
  return first && last ? { first, last } : undefined;
}

export interface AggregateAnatomy extends Anatomy {
  /** Runs that contributed. */
  runs: number;
}

/** Mean of each statistic across eligible runs; undefined when no run qualifies. */
export function aggregateAnatomy(runs: Run[]): AggregateAnatomy | undefined {
  const parts = runs.flatMap((run) => {
    const anatomy = runAnatomy(run);
    return anatomy ? [anatomy] : [];
  });
  if (parts.length === 0) {
    return undefined;
  }
  const fold = (pick: (anatomy: Anatomy) => ThirdStats): ThirdStats => {
    const stats: ThirdStats = {
      pace: mean(parts.map((part) => pick(part).pace)) ?? 0,
      skipShare: mean(parts.map((part) => pick(part).skipShare)) ?? 0,
      attention: mean(parts.map((part) => pick(part).attention)) ?? 0,
    };
    const completions = parts.flatMap((part) => {
      const ratio = pick(part).completion;
      return ratio === undefined ? [] : [ratio];
    });
    const meanCompletion = mean(completions);
    if (meanCompletion !== undefined) {
      stats.completion = meanCompletion;
    }
    return stats;
  };
  return { runs: parts.length, first: fold((part) => part.first), last: fold((part) => part.last) };
}

/** Platform hops by position: first, middle and last third of their run. */
export function hopPositionCounts(runs: Run[]): [number, number, number] {
  const counts: [number, number, number] = [0, 0, 0];
  for (const run of runs) {
    for (const hop of run.hops) {
      counts[hop.at < 1 / 3 ? 0 : hop.at < 2 / 3 ? 1 : 2] += 1;
    }
  }
  return counts;
}
