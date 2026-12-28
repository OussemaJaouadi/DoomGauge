// Recurring slots (R16): 30-minute bins where runs start on enough recorded days.

import { localDateKey, localMidnight } from '../../shared/time';
import type { Run } from './runs';

export const BIN_MINUTES = 30;
export const BINS_PER_DAY = (24 * 60) / BIN_MINUTES;
export const RECURRENCE_MIN_DAYS = 3;
export const RECURRENCE_MIN_SHARE = 0.3;

export interface Slot {
  /** Minutes since local midnight, inclusive start, exclusive end. */
  fromMin: number;
  toMin: number;
  /** Distinct recorded days with a run starting inside the slot. */
  days: number;
}

export interface Recurrence {
  /** Days in the range with at least one run: the denominator. */
  recordedDays: number;
  slots: Slot[];
  /** Days per bin, for drawing. */
  binDays: number[];
}

function binOf(instant: number): number {
  const midnight = localMidnight(localDateKey(instant)).getTime();
  return Math.min(BINS_PER_DAY - 1, Math.floor((instant - midnight) / (BIN_MINUTES * 60_000)));
}

/** Undefined when fewer than `RECURRENCE_MIN_DAYS` days have runs. */
export function recurrence(runs: Run[]): Recurrence | undefined {
  const daysPerBin: Set<string>[] = Array.from({ length: BINS_PER_DAY }, () => new Set<string>());
  const recorded = new Set<string>();
  for (const run of runs) {
    recorded.add(run.date);
    daysPerBin[binOf(run.start)]!.add(run.date);
  }
  if (recorded.size < RECURRENCE_MIN_DAYS) {
    return undefined;
  }
  const binDays = daysPerBin.map((days) => days.size);
  const needed = Math.max(RECURRENCE_MIN_DAYS, Math.ceil(recorded.size * RECURRENCE_MIN_SHARE));
  const slots: Slot[] = [];
  let open: { from: number; days: Set<string> } | undefined;
  const close = (end: number) => {
    if (open) {
      slots.push({ fromMin: open.from * BIN_MINUTES, toMin: end * BIN_MINUTES, days: open.days.size });
      open = undefined;
    }
  };
  daysPerBin.forEach((days, bin) => {
    if (days.size >= needed) {
      if (!open) {
        open = { from: bin, days: new Set(days) };
      } else {
        for (const day of days) open.days.add(day);
      }
    } else {
      close(bin);
    }
  });
  close(BINS_PER_DAY);
  return { recordedDays: recorded.size, slots, binDays };
}
