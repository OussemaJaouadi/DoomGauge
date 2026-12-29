// Per-sitting kinematic measurement: canonical 4-bucket reel classes (<3s / skim / full / loop),
// fast-skip blur streaks, muted/speed shares, attention ratio, tempo shift, and DSPS wind-down overlap.

import { EARLY_MORNING_CUTOFF_MIN, localClockMs } from '../../shared/mirror';
import { localMidnight } from '../../shared/time';
import { attention, classify } from './classify';
import type { Run } from './runs';

export interface SittingWeight {
  run: Run;
  isDeepPull: boolean;
  /** Settled/engaged visits (full + loop + skim + open). */
  watchedCount: number;
  /** Fast skips (<3s completed, canonical QUICK_SKIP_MS). */
  fastSkips: number;
  fullCount: number;
  loopCount: number;
  skimCount: number;
  watchedMs: number;
  fastSkipMs: number;
  /** Longest consecutive burst of fast skips (<3s) + adjacent scrolled-past passes. */
  longestBlur: number;
  mutedShare: number;
  fastRateShare: number;
  backCount: number;
  attentionRatio: number;
  /** Second-half minus first-half fast-skip share (defined for sittings >= 6 visits). */
  tempoShift?: number;
  switchBurst?: number;
  returnedSameTab?: boolean;
  pastWindDownMs: number;
  pastWindDown: boolean;
  windDownCutFraction?: number;
}

function overlapMs(start: number, end: number, winStart: number, winEnd: number): number {
  const from = Math.max(start, winStart);
  const to = Math.min(end, winEnd);
  return to > from ? to - from : 0;
}

export function measureSitting(run: Run, windDownMinutes: number, pullThresholdMs: number): SittingWeight {
  const midnight = localMidnight(run.date).getTime();
  const earlyEnd = localClockMs(run.date, EARLY_MORNING_CUTOFF_MIN);
  const earlyCutoff = windDownMinutes >= 24 * 60 ? localClockMs(run.date, windDownMinutes - 24 * 60) : midnight;
  const lateStart = windDownMinutes > 0 ? localClockMs(run.date, windDownMinutes) : Infinity;
  const nextEarlyEnd = localClockMs(run.date, 24 * 60 + EARLY_MORNING_CUTOFF_MIN);

  let watchedCount = 0;
  let fastSkips = 0;
  let fullCount = 0;
  let loopCount = 0;
  let skimCount = 0;
  let watchedMs = 0;
  let fastSkipMs = 0;
  let pastWindDownMs = 0;
  let mutedMs = 0;
  let fastRateMs = 0;
  let backCount = 0;
  let blurNow = 0;
  let longestBlur = 0;
  let attnSum = 0;
  let attnCount = 0;
  const half = Math.floor(run.visits.length / 2);
  let firstHalfSkips = 0;
  let secondHalfSkips = 0;

  run.visits.forEach((visit, index) => {
    const cls = classify(visit);
    const isSkip = cls === 'skip';
    const isLoop = cls === 'loop' || (visit.loops ?? 0) > 0;
    if (isSkip) {
      fastSkips += 1;
      fastSkipMs += visit.activeMs;
      blurNow += 1 + (visit.passes ?? 0);
      if (blurNow > longestBlur) longestBlur = blurNow;
    } else {
      if ((visit.passes ?? 0) >= 3 && (visit.passes ?? 0) > longestBlur) longestBlur = visit.passes ?? 0;
      blurNow = 0;
      watchedCount += 1;
      watchedMs += visit.activeMs;
      if (isLoop) loopCount += 1;
      else if (cls === 'full') fullCount += 1;
      else skimCount += 1;
    }
    if (run.visits.length >= 6 && isSkip) {
      if (index < half) firstHalfSkips += 1;
      else secondHalfSkips += 1;
    }
    mutedMs += visit.mutedMs ?? 0;
    if ((visit.rate ?? 1) > 1.05) fastRateMs += visit.activeMs;
    if (visit.back) backCount += 1;
    if (visit.endedOffset > 0) {
      attnSum += attention(visit);
      attnCount += 1;
    }
    if (windDownMinutes > 0) {
      for (const span of visit.spans) {
        const from = visit.startedAt + span.from;
        const to = visit.startedAt + span.to;
        pastWindDownMs += overlapMs(from, to, earlyCutoff, earlyEnd);
        pastWindDownMs += overlapMs(from, to, lateStart, nextEarlyEnd);
      }
    }
  });

  let windDownCutFraction: number | undefined;
  if (windDownMinutes > 0 && run.wallMs > 0) {
    if (run.start < lateStart && run.end > lateStart) {
      windDownCutFraction = (lateStart - run.start) / run.wallMs;
    } else if (windDownMinutes >= 24 * 60 && run.start < earlyCutoff && run.end > earlyCutoff) {
      windDownCutFraction = (earlyCutoff - run.start) / run.wallMs;
    }
  }

  const first = run.visits[0];
  const last = run.visits[run.visits.length - 1];
  const sitting: SittingWeight = {
    run,
    isDeepPull: run.activeMs >= pullThresholdMs,
    watchedCount,
    fastSkips,
    fullCount,
    loopCount,
    skimCount,
    watchedMs,
    fastSkipMs,
    longestBlur,
    mutedShare: run.activeMs > 0 ? mutedMs / run.activeMs : 0,
    fastRateShare: run.activeMs > 0 ? fastRateMs / run.activeMs : 0,
    backCount,
    attentionRatio: attnCount > 0 ? attnSum / attnCount : 1,
    pastWindDownMs,
    pastWindDown: pastWindDownMs > 0,
  };
  if (run.visits.length >= 6) {
    sitting.tempoShift = (secondHalfSkips / (run.visits.length - half)) - (firstHalfSkips / half);
  }
  if (first?.switchBurst !== undefined) sitting.switchBurst = first.switchBurst;
  if (last?.returnedSameTab !== undefined) sitting.returnedSameTab = last.returnedSameTab;
  if (windDownCutFraction !== undefined) sitting.windDownCutFraction = windDownCutFraction;
  return sitting;
}
