// Turns stored rollups into what the screens draw: hour columns, per-platform totals, day rows.

import { addDays, dayCount } from '../shared/time';
import { PLATFORMS, type DayRollup, type Platform } from '../shared/visit';

export type RangeKind = 'day' | '7d' | '30d' | '90d';
export const RANGE_DAYS: Record<RangeKind, number> = { day: 1, '7d': 7, '30d': 30, '90d': 90 };

export interface DateRange {
  fromDate: string;
  toDate: string;
}

export type PlatformValues = Record<Platform, number>;

export interface PlatformTotal {
  visits: number;
  activeMs: number;
}

export type PlatformTotals = Record<Platform, PlatformTotal>;

export interface DayRow {
  date: string;
  /** 24 entries, active ms per platform in each local hour. */
  columns: PlatformValues[];
  totals: PlatformTotals;
  visits: number;
  activeMs: number;
}

export interface RangeSummary {
  rows: DayRow[];
  totals: PlatformTotals;
  visits: number;
  activeMs: number;
  /** Largest single hour across every row, so rows share one scale. */
  maxColumnMs: number;
}

export function rangeEndingAt(kind: RangeKind, anchorDate: string): DateRange {
  return { fromDate: addDays(anchorDate, -(RANGE_DAYS[kind] - 1)), toDate: anchorDate };
}

export function rangeOverlaps(range: DateRange, dates: string[]): boolean {
  return dates.some((date) => date >= range.fromDate && date <= range.toDate);
}

export function zeroValues(): PlatformValues {
  return { youtube: 0, instagram: 0, facebook: 0 };
}

function zeroTotals(): PlatformTotals {
  return {
    youtube: { visits: 0, activeMs: 0 },
    instagram: { visits: 0, activeMs: 0 },
    facebook: { visits: 0, activeMs: 0 },
  };
}

export function summarizeDay(date: string, days: DayRollup[]): DayRow {
  const columns = Array.from({ length: 24 }, () => zeroValues());
  const totals = zeroTotals();
  for (const row of days) {
    if (row.date !== date) {
      continue;
    }
    totals[row.platform].visits += row.visits;
    totals[row.platform].activeMs += row.activeMs;
    row.hourMs.forEach((ms, hour) => {
      columns[hour]![row.platform] += ms;
    });
  }
  const visits = PLATFORMS.reduce((sum, platform) => sum + totals[platform].visits, 0);
  const activeMs = PLATFORMS.reduce((sum, platform) => sum + totals[platform].activeMs, 0);
  return { date, columns, totals, visits, activeMs };
}

export function summarizeRange(range: DateRange, days: DayRollup[]): RangeSummary {
  const rows: DayRow[] = [];
  const totals = zeroTotals();
  let maxColumnMs = 0;
  const count = Math.max(0, dayCount(range.fromDate, range.toDate));
  for (let offset = 0; offset < count; offset++) {
    const row = summarizeDay(addDays(range.fromDate, offset), days);
    rows.push(row);
    for (const platform of PLATFORMS) {
      totals[platform].visits += row.totals[platform].visits;
      totals[platform].activeMs += row.totals[platform].activeMs;
    }
    for (const column of row.columns) {
      const columnMs = column.youtube + column.instagram + column.facebook;
      maxColumnMs = Math.max(maxColumnMs, columnMs);
    }
  }
  const visits = PLATFORMS.reduce((sum, platform) => sum + totals[platform].visits, 0);
  const activeMs = PLATFORMS.reduce((sum, platform) => sum + totals[platform].activeMs, 0);
  return { rows, totals, visits, activeMs, maxColumnMs };
}
