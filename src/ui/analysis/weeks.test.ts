import { describe, expect, test } from 'bun:test';

import { edgeDrift, linearTrend, linearTrendXY, platformShareByWeek, recordedDays, rollingMedian, weekSlices, weekdayProfile } from './weeks';
import { visit } from './testSupport';

describe('weeks', () => {
  test('recorded days, complete 7-day slices, and weekday mean across full calendar span', () => {
    const visits = [
      visit({ date: '2026-10-12', clock: '09:00', active: 60 }), // Monday
      visit({ date: '2026-10-19', clock: '09:00', active: 120 }), // Monday
      visit({ date: '2026-10-13', clock: '09:00', active: 30 }), // Tuesday
    ];
    expect(recordedDays(visits)).toBe(3);
    // Trailing 2-day partial block (26..27) must be dropped.
    const slices = weekSlices(visits, '2026-10-12', '2026-10-27');
    expect(slices.map((slice) => slice.fromDate)).toEqual(['2026-10-12', '2026-10-19']);
    const profile = weekdayProfile(visits, '2026-10-12', '2026-10-25');
    expect(profile[0]).toBe(90_000);
    expect(profile[1]).toBe(15_000);
    expect(profile[6]).toBe(0);
  });

  test('edge drift and weekly platform shares reflect exact visit bounds and active weights', () => {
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
  });

  test('linearTrend skips gaps, linearTrendXY uses actual x coordinates, and rollingMedian keeps undefined centers', () => {
    const trend = linearTrend([10, undefined, 14, 16, 18])!;
    expect(trend.slope).toBeCloseTo(2);
    expect(trend.from).toBeCloseTo(10);
    expect(trend.to).toBeCloseTo(18);
    expect(linearTrend([1, 2])).toBeUndefined();

    const xy = linearTrendXY([{ x: 1, y: 7 }, { x: 2, y: 9 }, { x: 10, y: 25 }])!;
    expect(xy.slope).toBeCloseTo(2);
    expect(xy.intercept).toBeCloseTo(5);
    expect(linearTrendXY([{ x: 5, y: 1 }, { x: 5, y: 2 }, { x: 5, y: 3 }])).toBeUndefined();

    expect(rollingMedian([10, 100, undefined, 20, 30], 3)).toEqual([55, 55, undefined, 25, 25]);
  });
});
