import { describe, expect, test } from 'bun:test';

import { buildRuns } from './runs';
import { burst, visit } from './testSupport';
import { buildDayWeight, buildWeekWeights, minutesPastWindDown } from './weight';

const TODAY = '2026-10-18';
const WIND_DOWN = 23 * 60; // 23:00

describe('Weight Canvas metrics', () => {
  test('splits breaks (<15m) from deep pulls (>=15m), counts <10s skips, and detects 23:00 spillover', () => {
    const visits = [
      // Short break at 08:15: 2 reels, 1 watched (30s), 1 skipped (4s)
      visit({ date: TODAY, clock: '08:15', active: 30, platform: 'instagram' }),
      visit({ date: TODAY, clock: '08:16', active: 4, platform: 'instagram' }),
      // Deep pull starting at 22:45 crossing 23:00: 25 reels × 50s (~20m50s active)
      ...burst(TODAY, '22:45', 25, 50, { video: 45, platform: 'youtube' }),
      // Bounce-back within 15m at 23:15: 1 short skip
      visit({ date: TODAY, clock: '23:15', active: 5, platform: 'youtube' }),
    ];
    const runs = buildRuns(visits, 180_000);
    const day = buildDayWeight(runs, TODAY, WIND_DOWN);

    expect(day.breaksCount).toBe(2);
    expect(day.pullsCount).toBe(1);
    expect(day.pullShare).toBeGreaterThan(0.9);
    expect(day.watchedCount).toBe(26);
    expect(day.skippedCount).toBe(2);
    expect(day.returns15).toBe(1);
    expect(day.longestPull?.isDeepPull).toBe(true);
    expect(day.longestPull?.pastWindDown).toBe(true);
    expect(day.longestPull?.windDownCutFraction).toBeGreaterThan(0);
    expect(day.longestPull?.windDownCutFraction).toBeLessThan(1);
    expect(minutesPastWindDown(TODAY, day.lastReelEnd!, WIND_DOWN)).toBeGreaterThanOrEqual(15);
  });

  test('buildWeekWeights returns 7 consecutive days ending on anchor', () => {
    const visits = [visit({ date: TODAY, clock: '10:00', active: 60, platform: 'facebook' })];
    const week = buildWeekWeights(buildRuns(visits, 180_000), TODAY, WIND_DOWN);
    expect(week).toHaveLength(7);
    expect(week[6]!.date).toBe(TODAY);
    expect(week[6]!.totalMs).toBe(60_000);
    expect(week[0]!.totalMs).toBe(0);
  });
});
