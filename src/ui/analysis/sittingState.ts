// Deduced per-sitting behavioral states (Tunnel, Hunting, Fragmented, Clean)
// and daily unbroken Chrome-open focus stretches (uptime minus reel sittings).

import type { UptimeWindow } from '../../shared/messages';
import { EARLY_MORNING_CUTOFF_MIN, WIND_DOWN_MINUTES, type WindDownMinutes } from '../../shared/mirror';
import { addDays, localMidnight } from '../../shared/time';
import type { Run } from './runs';
import type { SittingWeight } from './sittingWeight';

export type SittingState = 'tunnel' | 'hunting' | 'fragmented' | 'clean';

const ACTIVE_WIND_DOWN = WIND_DOWN_MINUTES.filter((m): m is Exclude<WindDownMinutes, 0> => m > 0);
const MIN_WD = ACTIVE_WIND_DOWN[0]!;
const MAX_WD = ACTIVE_WIND_DOWN[ACTIVE_WIND_DOWN.length - 1]!;

/** Maps a local minute-of-day (wrapped or unwrapped) onto the non-uniform 22:00..04:00 wind-down track [0..100]. */
export function windDownTrackPct(minuteOfDay: number): number | undefined {
  const unwrapped = minuteOfDay < EARLY_MORNING_CUTOFF_MIN ? minuteOfDay + 24 * 60 : minuteOfDay;
  if (unwrapped < MIN_WD || unwrapped > MAX_WD) return undefined;
  for (let i = 0; i < ACTIVE_WIND_DOWN.length - 1; i += 1) {
    const a = ACTIVE_WIND_DOWN[i]!;
    const b = ACTIVE_WIND_DOWN[i + 1]!;
    if (unwrapped >= a && unwrapped <= b) {
      return ((i + (unwrapped - a) / (b - a)) / (ACTIVE_WIND_DOWN.length - 1)) * 100;
    }
  }
  return 100;
}

export function isHuntingSitting(sitting: SittingWeight): boolean {
  const total = sitting.watchedCount + sitting.fastSkips;
  const skipShare = total > 0 ? sitting.fastSkips / total : 0;
  return (total >= 3 && skipShare >= 0.45) || (sitting.fastSkips >= 4 && sitting.longestBlur >= 6);
}

export function classifySittingState(sitting: SittingWeight): SittingState {
  if (sitting.isDeepPull) return 'tunnel';
  if (isHuntingSitting(sitting)) return 'hunting';
  if (sitting.run.returnedAfterMs !== undefined) return 'fragmented';
  return 'clean';
}

export interface FocusStretch {
  start: number;
  end: number;
  durationMs: number;
}

export interface DayFocusSummary {
  stretches: FocusStretch[];
  longestMs: number;
  totalQuietMs: number;
}

/** Subtracts reel sittings from Chrome uptime windows on a local day to measure unbroken focus. */
export function buildDayFocusStretches(runs: Run[], uptime: UptimeWindow[], date: string): DayFocusSummary {
  const startOfDay = localMidnight(date).getTime();
  const endOfDay = localMidnight(addDays(date, 1)).getTime();
  const rawClips = uptime
    .map((u) => ({ start: Math.max(startOfDay, u.from), end: Math.min(endOfDay, u.to) }))
    .filter((u) => u.end > u.start)
    .sort((a, b) => a.start - b.start);

  // Merge overlapping uptime windows before subtracting runs so focus time is never double-counted.
  const clips: { start: number; end: number }[] = [];
  for (const clip of rawClips) {
    const prev = clips[clips.length - 1];
    if (prev && clip.start <= prev.end) {
      if (clip.end > prev.end) prev.end = clip.end;
    } else {
      clips.push({ start: clip.start, end: clip.end });
    }
  }

  const dayRuns = runs
    .filter((r) => r.end > startOfDay && r.start < endOfDay)
    .map((r) => ({ start: Math.max(startOfDay, r.start), end: Math.min(endOfDay, r.end) }))
    .sort((a, b) => a.start - b.start);

  const stretches: FocusStretch[] = [];
  for (const clip of clips) {
    let cursor = clip.start;
    for (const run of dayRuns) {
      if (run.end <= cursor) continue;
      if (run.start >= clip.end) break;
      if (run.start > cursor) {
        stretches.push({ start: cursor, end: run.start, durationMs: run.start - cursor });
      }
      cursor = Math.max(cursor, run.end);
    }
    if (cursor < clip.end) {
      stretches.push({ start: cursor, end: clip.end, durationMs: clip.end - cursor });
    }
  }

  let longestMs = 0;
  let totalQuietMs = 0;
  for (const s of stretches) {
    totalQuietMs += s.durationMs;
    if (s.durationMs > longestMs) longestMs = s.durationMs;
  }
  return { stretches, longestMs, totalQuietMs };
}
