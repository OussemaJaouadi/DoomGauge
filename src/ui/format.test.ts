import { describe, expect, test } from 'bun:test';

import { formatAxisClock, formatDuration } from './format';

describe('formatDuration', () => {
  test('uses one tier per magnitude with padded minor units and never goes negative', () => {
    expect(formatDuration(-5_000)).toBe('0s');
    expect(formatDuration(0)).toBe('0s');
    expect(formatDuration(999)).toBe('0s');
    expect(formatDuration(48_000)).toBe('48s');
    expect(formatDuration(60_000)).toBe('1m 00s');
    expect(formatDuration(725_000)).toBe('12m 05s');
    expect(formatDuration(3_600_000)).toBe('1h 00m');
    expect(formatDuration(20_520_000)).toBe('5h 42m');
  });
});

test('formatAxisClock preserves unwrapped post-midnight hours without wrapping to 00:00', () => {
  expect(formatAxisClock(0)).toBe('00:00');
  expect(formatAxisClock(1440)).toBe('24:00');
  expect(formatAxisClock(1530)).toBe('25:30');
  expect(formatAxisClock(-30)).toBe('00:00');
});
