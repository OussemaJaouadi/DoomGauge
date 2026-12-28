// Per-visit facts derived from stored fields only (R12): class, completion, attention ratio.

import { isQuickSkip, type Visit } from '../../shared/visit';

export const VISIT_CLASSES = ['open', 'interrupted', 'skip', 'loop', 'full', 'skim'] as const;
export type VisitClass = (typeof VISIT_CLASSES)[number];

/** Completion is undefined without a known video length. */
export const FULL_COMPLETION = 0.9;

/** `activeMs / videoMs`, or undefined when the video length is unknown. */
export function completion(visit: Pick<Visit, 'activeMs' | 'videoMs'>): number | undefined {
  return visit.videoMs === undefined || visit.videoMs <= 0 ? undefined : visit.activeMs / visit.videoMs;
}

/** Share of the time in the viewer that was focused playback. Zero for a visit with no dwell yet. */
export function attention(visit: Pick<Visit, 'activeMs' | 'endedOffset'>): number {
  return visit.endedOffset > 0 ? Math.min(1, visit.activeMs / visit.endedOffset) : 0;
}

export function classify(visit: Visit): VisitClass {
  if (visit.status === 'open') {
    return 'open';
  }
  if (visit.status === 'interrupted') {
    return 'interrupted';
  }
  if (isQuickSkip(visit)) {
    return 'skip';
  }
  const ratio = completion(visit);
  if (ratio === undefined) {
    return 'skim';
  }
  if (ratio > 1) {
    return 'loop';
  }
  return ratio >= FULL_COMPLETION ? 'full' : 'skim';
}

export function visitEnd(visit: Pick<Visit, 'startedAt' | 'endedOffset'>): number {
  return visit.startedAt + visit.endedOffset;
}

/** Median of a list; undefined when empty. */
export function median(values: number[]): number | undefined {
  return percentile(values, 0.5);
}

/** Nearest-rank percentile with linear interpolation; undefined when empty. */
export function percentile(values: number[], p: number): number | undefined {
  if (values.length === 0) {
    return undefined;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const rank = (sorted.length - 1) * Math.min(1, Math.max(0, p));
  const low = Math.floor(rank);
  const high = Math.ceil(rank);
  return sorted[low]! + (sorted[high]! - sorted[low]!) * (rank - low);
}

export function mean(values: number[]): number | undefined {
  return values.length === 0 ? undefined : values.reduce((sum, value) => sum + value, 0) / values.length;
}
