// Visit builders for analysis tests. Times are local, built from a date key and a clock.

import { localMidnight } from '../../shared/time';
import type { Platform, Visit, VisitStatus } from '../../shared/visit';

let counter = 0;

export function at(date: string, clock: string): number {
  const [hours, minutes, seconds = '0'] = clock.split(':');
  return localMidnight(date).getTime() + Number(hours) * 3_600_000 + Number(minutes) * 60_000 + Number(seconds) * 1_000;
}

export interface VisitSpec {
  date: string;
  clock: string;
  platform?: Platform;
  /** Seconds of focused playback; the visit is one span unless `spans` is given. */
  active: number;
  /** Seconds in the viewer; defaults to `active`. */
  dwell?: number;
  video?: number;
  status?: VisitStatus;
  reelId?: string;
}

export function visit(spec: VisitSpec): Visit {
  counter += 1;
  const activeMs = Math.round(spec.active * 1000);
  const endedOffset = Math.round((spec.dwell ?? spec.active) * 1000);
  const result: Visit = {
    id: `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`,
    platform: spec.platform ?? 'youtube',
    startedAt: at(spec.date, spec.clock),
    endedOffset,
    activeMs,
    spans: activeMs > 0 ? [{ from: 0, to: activeMs }] : [],
    revision: 1,
    status: spec.status ?? 'completed',
  };
  if (spec.video !== undefined) {
    result.videoMs = Math.round(spec.video * 1000);
  }
  if (spec.reelId !== undefined) {
    result.reelId = spec.reelId;
  }
  return result;
}

/** `count` back-to-back visits of `each` seconds starting at `clock`, `gapSeconds` apart. */
export function burst(date: string, clock: string, count: number, each: number, options: Partial<VisitSpec> & { gapSeconds?: number } = {}): Visit[] {
  const { gapSeconds = 2, ...rest } = options;
  const start = at(date, clock);
  return Array.from({ length: count }, (_, index) => {
    const offset = index * (each + gapSeconds) * 1000;
    const instant = start + offset;
    const base = new Date(instant);
    const clockAt = `${base.getHours()}:${base.getMinutes()}:${base.getSeconds()}`;
    return visit({ date, clock: clockAt, active: each, ...rest });
  });
}
