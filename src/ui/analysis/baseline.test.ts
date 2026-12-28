import { describe, expect, test } from 'bun:test';

import { BASELINE_MIN_DAYS, dayCutBaseline, msSinceMidnight, position, windowBaseline } from './baseline';
import { at, visit } from './testSupport';
import { addDays } from '../../shared/time';
import type { Visit } from '../../shared/visit';

const TODAY = '2026-10-18';
const total = (visits: Visit[]) => visits.reduce((sum, v) => sum + v.activeMs, 0);
const count = (visits: Visit[]) => (visits.length === 0 ? undefined : visits.length);

describe('dayCutBaseline', () => {
  test('cuts each past day at the same clock time and counts empty days as the metric says', () => {
    const visits: Visit[] = [];
    for (let back = 1; back <= 10; back++) {
      const date = addDays(TODAY, -back);
      visits.push(visit({ date, clock: '09:00', active: 60 }));
      visits.push(visit({ date, clock: '20:00', active: 600 }));
    }
    const cut = msSinceMidnight(at(TODAY, '14:32'));
    const totals = dayCutBaseline(visits, TODAY, cut, total);
    expect(totals).toMatchObject({ min: 0, max: 60_000, samples: 28 });
    const counts = dayCutBaseline(visits, TODAY, cut, count);
    expect(counts).toMatchObject({ min: 1, max: 1, samples: 10 });
  });

  test('needs at least the minimum number of usable days', () => {
    const visits = Array.from({ length: BASELINE_MIN_DAYS - 1 }, (_, i) => visit({ date: addDays(TODAY, -(i + 1)), clock: '09:00', active: 60 }));
    expect(dayCutBaseline(visits, TODAY, 24 * 3_600_000, count)).toBeUndefined();
  });

  test('today itself is never part of its own baseline', () => {
    const visits = [visit({ date: TODAY, clock: '09:00', active: 9_999 })];
    expect(dayCutBaseline(visits, TODAY, 24 * 3_600_000, total)!.max).toBe(0);
  });
});

describe('windowBaseline', () => {
  test('uses previous non-overlapping windows ending the day before the range', () => {
    const visits = [
      visit({ date: '2026-10-11', clock: '09:00', active: 10 }), // window 1: 10-05..10-11
      visit({ date: '2026-10-04', clock: '09:00', active: 20 }), // window 2: 09-28..10-04
      visit({ date: '2026-10-12', clock: '09:00', active: 99 }), // inside the range, excluded
    ];
    expect(windowBaseline(visits, '2026-10-12', 7, total)).toMatchObject({ min: 0, max: 20_000, samples: 4 });
    expect(windowBaseline(visits, '2026-10-12', 7, count)).toMatchObject({ min: 1, max: 1, samples: 2 });
  });
});

test('position clamps and centres a flat baseline', () => {
  const b = (min: number, max: number) => ({ min, max, samples: 3, values: [min, max] });
  expect(position(5, b(0, 10))).toBe(0.5);
  expect(position(-1, b(0, 10))).toBe(0);
  expect(position(11, b(0, 10))).toBe(1);
  expect(position(7, b(7, 7))).toBe(0.5);
});
