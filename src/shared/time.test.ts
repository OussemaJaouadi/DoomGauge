import { describe, expect, test } from 'bun:test';

import { addDays, dayCount, isDateKey, localDateKey, localMidnight, splitByLocalHour } from './time';

function at(year: number, month: number, day: number, hour = 0, minute = 0, second = 0, ms = 0): number {
  return new Date(year, month - 1, day, hour, minute, second, ms).getTime();
}

describe('date keys', () => {
  test('format and parse round-trip in local time', () => {
    expect(localDateKey(at(2026, 3, 7))).toBe('2026-03-07');
    expect(localMidnight('2026-03-07').getTime()).toBe(at(2026, 3, 7));
  });

  test('validate shape and calendar', () => {
    expect(isDateKey('2026-10-18')).toBe(true);
    expect(isDateKey('2026-02-29')).toBe(false);
    expect(isDateKey('2024-02-29')).toBe(true);
    expect(isDateKey('2026-13-01')).toBe(false);
    expect(isDateKey('20261018')).toBe(false);
    expect(isDateKey(42)).toBe(false);
  });

  test('add days across month and year ends', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2026-10-18', -29)).toBe('2026-09-19');
  });

  test('count days inclusively', () => {
    expect(dayCount('2026-10-18', '2026-10-18')).toBe(1);
    expect(dayCount('2026-10-12', '2026-10-18')).toBe(7);
    expect(dayCount('2026-09-19', '2026-10-18')).toBe(30);
  });
});

describe('splitByLocalHour', () => {
  test('keeps a span inside one hour whole', () => {
    expect(splitByLocalHour(at(2026, 10, 18, 14, 10), at(2026, 10, 18, 14, 25)))
      .toEqual([{ date: '2026-10-18', hour: 14, ms: 15 * 60_000 }]);
  });

  test('splits at hour boundaries and preserves the total', () => {
    const slices = splitByLocalHour(at(2026, 10, 18, 14, 50), at(2026, 10, 18, 16, 5));
    expect(slices).toEqual([
      { date: '2026-10-18', hour: 14, ms: 10 * 60_000 },
      { date: '2026-10-18', hour: 15, ms: 60 * 60_000 },
      { date: '2026-10-18', hour: 16, ms: 5 * 60_000 },
    ]);
    expect(slices.reduce((sum, slice) => sum + slice.ms, 0)).toBe(75 * 60_000);
  });

  test('splits at midnight into two dates', () => {
    expect(splitByLocalHour(at(2026, 10, 18, 23, 59, 30), at(2026, 10, 19, 0, 0, 30))).toEqual([
      { date: '2026-10-18', hour: 23, ms: 30_000 },
      { date: '2026-10-19', hour: 0, ms: 30_000 },
    ]);
  });

  test('returns nothing for empty or reversed intervals', () => {
    expect(splitByLocalHour(at(2026, 10, 18, 1), at(2026, 10, 18, 1))).toEqual([]);
    expect(splitByLocalHour(at(2026, 10, 18, 2), at(2026, 10, 18, 1))).toEqual([]);
  });

  test('preserves totals across a 36-hour span and never stalls', () => {
    const start = at(2026, 3, 28, 22, 30);
    const end = start + 36 * 3_600_000;
    const slices = splitByLocalHour(start, end);
    expect(slices.reduce((sum, slice) => sum + slice.ms, 0)).toBe(36 * 3_600_000);
    expect(slices.length).toBeGreaterThanOrEqual(36);
    expect(slices.length).toBeLessThanOrEqual(39);
    expect(slices.every((slice) => slice.ms > 0 && slice.hour >= 0 && slice.hour <= 23)).toBe(true);
  });
});
