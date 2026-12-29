// Shared range constants and date-overlap predicate used by activity hooks and Sittings.

import type { DateRange } from '../shared/time';

export const RANGE_KINDS = ['day', '7d', '30d', '90d'] as const;
export type RangeKind = (typeof RANGE_KINDS)[number];
export const RANGE_DAYS: Record<RangeKind, number> = { day: 1, '7d': 7, '30d': 30, '90d': 90 };

export function rangeOverlaps(range: DateRange, dates: string[]): boolean {
  return dates.some((date) => date >= range.fromDate && date <= range.toDate);
}
