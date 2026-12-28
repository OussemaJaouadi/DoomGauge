import { describe, expect, test } from 'bun:test';

import { doseLag, edgeDrift, linearTrend, linearTrendXY, platformShareByWeek, rankCorrelation, recordedDays, similarity, weekSimilarities, weekSlices, weekdayProfile } from './weeks';
import { visit } from './testSupport';

describe('weeks', () => {
  test('recorded days, slices and weekday profile', () => {
    const visits = [
      visit({ date: '2026-10-12', clock: '09:00', active: 60 }), // Monday
      visit({ date: '2026-10-19', clock: '09:00', active: 120 }), // Monday
      visit({ date: '2026-10-13', clock: '09:00', active: 30 }), // Tuesday
    ];
    expect(recordedDays(visits)).toBe(3);
    const slices = weekSlices(visits, '2026-10-12', '2026-10-27');
    expect(slices.map((slice) => slice.fromDate)).toEqual(['2026-10-12', '2026-10-19']);
    const profile = weekdayProfile(visits, '2026-10-12', '2026-10-25');
    expect(profile[0]).toBe(90_000);
    expect(profile[1]).toBe(15_000);
    expect(profile[6]).toBe(0);
  });

  test('similarity is cosine and undefined against an empty week', () => {
    expect(similarity([1, 0], [1, 0])).toBe(1);
    expect(similarity([1, 0], [0, 1])).toBe(0);
    expect(similarity([0, 0], [1, 1])).toBeUndefined();
    const slices = weekSlices([visit({ date: '2026-10-12', clock: '09:00', active: 60 }), visit({ date: '2026-10-19', clock: '09:00', active: 60 })], '2026-10-12', '2026-10-25');
    expect(weekSimilarities(slices)).toEqual([1]);
  });

  test('edge drift, platform shares and dose lag', () => {
    const visits = [
      visit({ date: '2026-10-12', clock: '09:00', active: 60, platform: 'youtube' }),
      visit({ date: '2026-10-12', clock: '23:00', active: 120, platform: 'instagram' }),
      visit({ date: '2026-10-13', clock: '08:30', active: 60, platform: 'instagram' }),
    ];
    expect(edgeDrift(visits)).toEqual([
      { date: '2026-10-12', firstMin: 540, lastMin: 23 * 60 + 2 },
      { date: '2026-10-13', firstMin: 510, lastMin: 511 },
    ]);
    const [week] = platformShareByWeek(weekSlices(visits, '2026-10-12', '2026-10-18'));
    expect(week!.shares.youtube).toBeCloseTo(0.25);
    expect(week!.shares.instagram).toBeCloseTo(0.75);
    expect(doseLag(visits)).toEqual([{ date: '2026-10-12', totalMs: 180_000, nextFirstMin: 510 }]);
  });
});

test('rank correlation', () => {
  expect(rankCorrelation([1, 2, 3, 4, 5], [2, 4, 6, 8, 10])).toBeCloseTo(1);
  expect(rankCorrelation([1, 2, 3, 4, 5], [5, 4, 3, 2, 1])).toBeCloseTo(-1);
  expect(rankCorrelation([1, 2, 3], [1, 2, 3])).toBeUndefined();
  expect(rankCorrelation([1, 1, 1, 1, 1], [1, 2, 3, 4, 5])).toBeUndefined();
});

test('linear trend', () => {
  const trend = linearTrend([10, undefined, 14, 16, 18])!;
  expect(trend.slope).toBeCloseTo(2);
  expect(trend.from).toBeCloseTo(10);
  expect(trend.to).toBeCloseTo(18);
  expect(trend.points).toBe(4);
  expect(linearTrend([1, 2])).toBeUndefined();
});

test('linearTrendXY regresses on actual x coordinates, not array index', () => {
  // Exact line y = 2x + 5 with non-uniform x spacing
  const trend = linearTrendXY([
    { x: 1, y: 7 },
    { x: 2, y: 9 },
    { x: 10, y: 25 },
  ])!;
  expect(trend.slope).toBeCloseTo(2);
  expect(trend.intercept).toBeCloseTo(5);
  expect(trend.from).toBeCloseTo(7);
  expect(trend.to).toBeCloseTo(25);
  expect(linearTrendXY([{ x: 5, y: 1 }, { x: 5, y: 2 }, { x: 5, y: 3 }])).toBeUndefined();
});
