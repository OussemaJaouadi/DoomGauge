import { describe, expect, test } from 'bun:test';

import { attention, classify, completion, median, percentile } from './classify';
import { visit } from './testSupport';

describe('classify', () => {
  test('status first, then quick skip, then completion tiers', () => {
    expect(classify(visit({ date: '2026-10-18', clock: '10:00', active: 20, status: 'open' }))).toBe('open');
    expect(classify(visit({ date: '2026-10-18', clock: '10:00', active: 20, status: 'interrupted' }))).toBe('interrupted');
    expect(classify(visit({ date: '2026-10-18', clock: '10:00', active: 2.9, video: 30 }))).toBe('skip');
    expect(classify(visit({ date: '2026-10-18', clock: '10:00', active: 45, video: 30 }))).toBe('loop');
    expect(classify(visit({ date: '2026-10-18', clock: '10:00', active: 27, video: 30 }))).toBe('full');
    expect(classify(visit({ date: '2026-10-18', clock: '10:00', active: 26.9, video: 30 }))).toBe('skim');
  });

  test('a visit without a video length is a skim, never a full watch or loop', () => {
    expect(classify(visit({ date: '2026-10-18', clock: '10:00', active: 500 }))).toBe('skim');
    expect(completion(visit({ date: '2026-10-18', clock: '10:00', active: 500 }))).toBeUndefined();
  });

  test('attention is active over dwell, capped at one, zero without dwell', () => {
    expect(attention(visit({ date: '2026-10-18', clock: '10:00', active: 30, dwell: 40 }))).toBeCloseTo(0.75);
    expect(attention({ activeMs: 10, endedOffset: 0 })).toBe(0);
    expect(attention({ activeMs: 20, endedOffset: 10 })).toBe(1);
  });
});

describe('median and percentile', () => {
  test('interpolate and handle empty input', () => {
    expect(median([])).toBeUndefined();
    expect(median([5])).toBe(5);
    expect(median([1, 3])).toBe(2);
    expect(median([3, 1, 2])).toBe(2);
    expect(percentile([10, 20, 30, 40, 50], 0.9)).toBeCloseTo(46);
  });
});
