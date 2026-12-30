// Pure multi-day Behavioral BI deductions: Sitting Survival Curve (escape-velocity knee),
// 7x24 Vulnerability Matrix, 3-Node Gateway->Sink Flow, and Next-Day Late-Night Tax.

import { DEEP_PULL_MS } from '../../shared/mirror';
import { addDays } from '../../shared/time';
import { PLATFORMS, type Platform } from '../../shared/visit';
import { median } from './classify';
import type { Run } from './runs';
import { classifySittingState, type SittingState } from './sittingState';
import { measureSitting } from './sittingWeight';
import { buildDayWeight, type DayWeight } from './weight';

export interface SurvivalPoint { minute: number; remainingShare: number; count: number; }
export interface SurvivalCurve {
  points: SurvivalPoint[];
  totalRuns: number;
  kneeMin?: number;
  endBeforeKneeShare?: number;
  tunnelAfterKneeShare?: number;
}

export function buildSurvivalCurve(runs: Run[], pullThresholdMs = DEEP_PULL_MS, maxMin = 25): SurvivalCurve {
  const totalRuns = runs.length;
  const pullMin = Math.max(5, Math.round(pullThresholdMs / 60_000));
  const limit = Math.max(maxMin, pullMin);
  const buckets = new Int32Array(limit + 2);
  let tunnels = 0;
  for (const r of runs) {
    const wholeMin = Math.min(limit + 1, Math.floor(Math.max(0, r.activeMs) / 60_000));
    buckets[wholeMin] = (buckets[wholeMin] ?? 0) + 1;
    if (r.activeMs >= pullThresholdMs) tunnels += 1;
  }
  const suffix = new Int32Array(limit + 2);
  for (let m = limit + 1, acc = 0; m >= 0; m -= 1) {
    acc += buckets[m] ?? 0;
    suffix[m] = acc;
  }
  const points: SurvivalPoint[] = Array.from({ length: maxMin + 1 }, (_, m) => ({
    minute: m,
    remainingShare: totalRuns > 0 ? (suffix[m] ?? 0) / totalRuns : 0,
    count: suffix[m] ?? 0,
  }));
  if (totalRuns < 6 || tunnels === 0) return { points, totalRuns };

  for (let m = 3; m < pullMin; m += 1) {
    const reached = suffix[m] ?? 0;
    if (reached < 3) break;
    const rate = tunnels / reached;
    if (rate >= 0.45) {
      return { points, totalRuns, kneeMin: m, endBeforeKneeShare: (totalRuns - reached) / totalRuns, tunnelAfterKneeShare: rate };
    }
  }
  return { points, totalRuns };
}

export interface MatrixCell { weekday: number; hour: number; count: number; totalMs: number; dominant: SittingState; }
export interface VulnerabilityMatrix { cells: MatrixCell[]; maxCount: number; peak?: MatrixCell; }

export function buildVulnerabilityMatrix(
  runs: Run[],
  windDownMinutes: number,
  pullThresholdMs = DEEP_PULL_MS,
  dayWeights?: Map<string, DayWeight>,
): VulnerabilityMatrix {
  const buckets = Array.from({ length: 7 * 24 }, (_, idx) => ({
    weekday: Math.floor(idx / 24),
    hour: idx % 24,
    count: 0,
    totalMs: 0,
    states: { tunnel: 0, hunting: 0, fragmented: 0, clean: 0 } as Record<SittingState, number>,
  }));
  const byRunId = new Map<string, ReturnType<typeof measureSitting>>();
  if (dayWeights) {
    for (const day of dayWeights.values()) {
      for (const s of day.sittings) byRunId.set(s.run.id, s);
    }
  }
  for (const run of runs) {
    const d = new Date(run.start);
    const bucket = buckets[((d.getDay() + 6) % 7) * 24 + d.getHours()]!;
    bucket.count += 1;
    bucket.totalMs += run.activeMs;
    const measured = byRunId.get(run.id) ?? measureSitting(run, windDownMinutes, pullThresholdMs);
    bucket.states[classifySittingState(measured)] += 1;
  }
  let maxCount = 0;
  let peak: MatrixCell | undefined;
  const cells: MatrixCell[] = buckets.map((b) => {
    const dominant: SittingState = b.states.tunnel > 0 && b.states.tunnel >= b.states.hunting
      ? 'tunnel' : b.states.hunting > 0 ? 'hunting' : b.states.fragmented > 0 ? 'fragmented' : 'clean';
    const cell: MatrixCell = { weekday: b.weekday, hour: b.hour, count: b.count, totalMs: b.totalMs, dominant };
    if (b.count > maxCount) { maxCount = b.count; peak = cell; }
    return cell;
  });
  return { cells, maxCount, peak };
}

export interface PlatformFlowNode {
  platform: Platform; entries: number; entryShare: number;
  activeMs: number; activeShare: number; pullMs: number; pullShare: number;
}
export interface PlatformFlowLink { from: Platform; to: Platform; count: number; }
export interface PlatformFlow { nodes: PlatformFlowNode[]; links: PlatformFlowLink[]; totalHops: number; }

export function buildPlatformFlow(runs: Run[], pullThresholdMs = DEEP_PULL_MS): PlatformFlow {
  const entries: Record<Platform, number> = { youtube: 0, instagram: 0, facebook: 0 };
  const activeMs: Record<Platform, number> = { youtube: 0, instagram: 0, facebook: 0 };
  const pullMs: Record<Platform, number> = { youtube: 0, instagram: 0, facebook: 0 };
  const hopMap = new Map<string, PlatformFlowLink>();
  let totalHops = 0;

  for (const run of runs) {
    entries[run.firstPlatform] += 1;
    const isPull = run.activeMs >= pullThresholdMs;
    for (const v of run.visits) {
      activeMs[v.platform] += v.activeMs;
      if (isPull) pullMs[v.platform] += v.activeMs;
    }
    for (const hop of run.hops) {
      const key = `${hop.from}->${hop.to}`;
      const existing = hopMap.get(key);
      if (existing) existing.count += 1;
      else hopMap.set(key, { from: hop.from, to: hop.to, count: 1 });
      totalHops += 1;
    }
  }

  const totalEntries = Math.max(1, runs.length);
  const totalActive = Math.max(1, activeMs.youtube + activeMs.instagram + activeMs.facebook);
  const totalPull = pullMs.youtube + pullMs.instagram + pullMs.facebook;

  const nodes: PlatformFlowNode[] = PLATFORMS.map((platform) => ({
    platform,
    entries: entries[platform],
    entryShare: runs.length > 0 ? entries[platform] / totalEntries : 0,
    activeMs: activeMs[platform],
    activeShare: activeMs[platform] / totalActive,
    pullMs: pullMs[platform],
    pullShare: totalPull > 0 ? pullMs[platform] / totalPull : 0,
  }));

  return { nodes, links: [...hopMap.values()].sort((a, b) => b.count - a.count), totalHops };
}

export interface LagDayPoint { date: string; nextSkipShare: number; nextRebounds: number; }
export interface NextDayTax {
  windDownEnabled: boolean; hasEnoughSamples: boolean;
  calm: LagDayPoint[]; late: LagDayPoint[];
  calmMedianSkip?: number; lateMedianSkip?: number; skipDeltaPts?: number;
  calmMedianRebounds?: number; lateMedianRebounds?: number;
}

const MIN_TAX_DAYS = 2;
const MIN_NEXT_DAY_VISITS = 3;

export function buildNextDayTax(
  runsByDate: Map<string, Run[]>,
  windDownMinutes: number,
  pullThresholdMs = DEEP_PULL_MS,
  dayWeights?: Map<string, DayWeight>,
): NextDayTax {
  if (windDownMinutes <= 0) {
    return { windDownEnabled: false, hasEnoughSamples: false, calm: [], late: [] };
  }
  const dates = [...runsByDate.keys()].sort();
  const calm: LagDayPoint[] = [];
  const late: LagDayPoint[] = [];
  const getDay = (d: string) => dayWeights?.get(d) ?? buildDayWeight(runsByDate, d, windDownMinutes, pullThresholdMs);

  for (const date of dates) {
    const nextDate = addDays(date, 1);
    if (!runsByDate.has(nextDate)) continue;
    const d0 = getDay(date);
    const d1 = getDay(nextDate);
    if (d0.totalMs <= 0 || d1.totalMs <= 0 || d1.watchedCount + d1.fastSkips < MIN_NEXT_DAY_VISITS) continue;
    const point: LagDayPoint = { date: nextDate, nextSkipShare: d1.fastSkipShare, nextRebounds: d1.returns15 };
    if (d0.pastWindDownMs > 0) late.push(point);
    else calm.push(point);
  }

  const calmMedianSkip = median(calm.map((p) => p.nextSkipShare));
  const lateMedianSkip = median(late.map((p) => p.nextSkipShare));
  const hasEnoughSamples = calm.length >= MIN_TAX_DAYS && late.length >= MIN_TAX_DAYS;
  return {
    windDownEnabled: true,
    hasEnoughSamples,
    calm,
    late,
    calmMedianSkip,
    lateMedianSkip,
    skipDeltaPts: calmMedianSkip !== undefined && lateMedianSkip !== undefined ? Math.round((lateMedianSkip - calmMedianSkip) * 100) : undefined,
    calmMedianRebounds: median(calm.map((p) => p.nextRebounds)),
    lateMedianRebounds: median(late.map((p) => p.nextRebounds)),
  };
}
