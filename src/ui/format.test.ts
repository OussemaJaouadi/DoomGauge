import { describe, expect, test } from 'bun:test';

import { formatClock, formatCount, formatDateLong, formatDayShort, formatDuration, formatRangeLabel } from './format';

describe('formatDuration', () => {
  test('uses one tier per magnitude with padded minor units', () => {
    expect(formatDuration(0)).toBe('0s');
    expect(formatDuration(999)).toBe('0s');
    expect(formatDuration(48_000)).toBe('48s');
    expect(formatDuration(60_000)).toBe('1m 00s');
    expect(formatDuration(725_000)).toBe('12m 05s');
    expect(formatDuration(3_600_000)).toBe('1h 00m');
    expect(formatDuration(3_780_000)).toBe('1h 03m');
    expect(formatDuration(20_520_000)).toBe('5h 42m');
  });

  test('never goes negative', () => {
    expect(formatDuration(-5_000)).toBe('0s');
  });
});

describe('dates', () => {
  test('long and short day labels', () => {
    expect(formatDateLong('2026-10-18')).toBe('Sunday 18 October');
    expect(formatDayShort('2026-10-18')).toBe('Sun 18');
  });

  test('range labels collapse the month when shared', () => {
    expect(formatRangeLabel('2026-10-12', '2026-10-18')).toBe('12 to 18 October');
    expect(formatRangeLabel('2026-09-28', '2026-10-04')).toBe('28 September to 4 October');
    expect(formatRangeLabel('2026-10-18', '2026-10-18')).toBe('Sunday 18 October');
  });

  test('clock pads hours and minutes', () => {
    expect(formatClock(new Date(2026, 9, 18, 9, 7).getTime())).toBe('09:07');
  });
});

test('counts use grouping', () => {
  expect(formatCount(1234)).toBe('1,234');
});
