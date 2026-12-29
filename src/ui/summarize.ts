// Shared range constants and date-overlap predicate used by activity hooks and Sittings.

export type RangeKind = 'day' | '7d' | '30d' | '90d';
export const RANGE_DAYS: Record<RangeKind, number> = { day: 1, '7d': 7, '30d': 30, '90d': 90 };

export interface DateRange {
  fromDate: string;
  toDate: string;
}

export function rangeOverlaps(range: DateRange, dates: string[]): boolean {
  return dates.some((date) => date >= range.fromDate && date <= range.toDate);
}
