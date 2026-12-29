import { describe, expect, test } from 'bun:test';

import { formatWindDownLabel, isPastWindDown, parseMirrorConfig } from '../../shared/mirror';
import { localMidnight } from '../../shared/time';
import { buildWeekdayBaseline, personalCircadianAnchor, personalSittingThreshold, witnessedQuietCoverage } from './baselines';
import { buildRuns } from './runs';
import { burst, visit } from './testSupport';
import { buildDayWeight, buildWeekWeights, groupRunsByDate, minutesPastWindDown } from './weight';

const TODAY = '2026-10-18';
const WIND_DOWN = 23 * 60; // 23:00

describe('Weight Canvas v3 metrics', () => {
  test('splits breaks (<15m) from deep pulls (>=15m), uses canonical <3s skips, tracks blur & 23:00 spillover', () => {
    const visits = [
      // Short break at 08:15: 1 watched (30s), 2 fast skips (<3s)
      visit({ date: TODAY, clock: '08:15', active: 30, platform: 'instagram' }),
      visit({ date: TODAY, clock: '08:16', active: 2, platform: 'instagram' }),
      visit({ date: TODAY, clock: '08:16', active: 1, platform: 'instagram' }),
      // Deep pull starting at 22:45 crossing 23:00: 25 reels × 50s (~20m50s active)
      ...burst(TODAY, '22:45', 25, 50, { video: 45, platform: 'youtube' }),
      // Bounce-back within 5m/15m at 23:12: 1 fast skip (<3s)
      visit({ date: TODAY, clock: '23:12', active: 2, platform: 'youtube' }),
    ];
    const runs = buildRuns(visits, 180_000);
    const day = buildDayWeight(groupRunsByDate(runs), TODAY, WIND_DOWN);

    expect(day.breaksCount).toBe(2);
    expect(day.pullsCount).toBe(1);
    expect(day.pullShare).toBeGreaterThan(0.9);
    expect(day.watchedCount).toBe(26);
    expect(day.fastSkips).toBe(3);
    expect(day.longestBlur).toBe(2);
    expect(day.returns15).toBe(1);
    expect(day.longestPull?.isDeepPull).toBe(true);
    expect(day.longestPull?.pastWindDown).toBe(true);
    expect(day.longestPull?.windDownCutFraction).toBeGreaterThan(0);
    expect(day.longestPull?.windDownCutFraction).toBeLessThan(1);
    expect(minutesPastWindDown(TODAY, day.lastReelEnd!, WIND_DOWN)).toBeGreaterThanOrEqual(12);
  });

  test('DSPS wind-down supports Off (0) and after-midnight cutoffs (02:00 = 1560m) without false alarms', () => {
    const midnight = localMidnight(TODAY).getTime();
    const at0130 = midnight + 90 * 60_000;
    const at0230 = midnight + 150 * 60_000;
    const at2345 = midnight + (23 * 60 + 45) * 60_000;

    expect(formatWindDownLabel(0)).toBe('Off');
    expect(formatWindDownLabel(26 * 60)).toBe('02:00');
    expect(isPastWindDown(at0130, 0)).toBe(false);
    expect(minutesPastWindDown(TODAY, at0130, 0)).toBe(0);
    expect(isPastWindDown(at0130, 26 * 60)).toBe(false);
    expect(minutesPastWindDown(TODAY, at0130, 26 * 60)).toBe(0);
    expect(isPastWindDown(at2345, 26 * 60)).toBe(false);
    expect(isPastWindDown(at0230, 26 * 60)).toBe(true);
    expect(minutesPastWindDown(TODAY, at0230, 26 * 60)).toBe(30);
  });

  test('legacy v2 MirrorConfig { pill: true } upgrades smoothly to mode: counter', () => {
    const upgraded = parseMirrorConfig({ pill: true, airlockMinutes: 15, airlockAtWindDown: false, windDownMinutes: 1380 });
    expect(upgraded).toEqual({
      mode: 'counter',
      airlockMinutes: 15,
      airlockAtWindDown: false,
      windDownMinutes: 1380,
      sessionGapMs: 180_000,
      exitMode: 'previous-tab',
      toolbarCue: false,
    });
  });

  test('buildWeekWeights and rolling baselines compute cleanly', () => {
    const visits = [
      visit({ date: '2026-09-27', clock: '22:30', active: 120, platform: 'facebook' }),
      visit({ date: '2026-10-04', clock: '22:40', active: 180, platform: 'facebook' }),
      visit({ date: '2026-10-11', clock: '22:50', active: 240, platform: 'facebook' }),
      visit({ date: '2026-10-14', clock: '23:10', active: 90, platform: 'youtube' }),
      visit({ date: '2026-10-15', clock: '23:20', active: 90, platform: 'youtube' }),
      visit({ date: '2026-10-16', clock: '23:00', active: 90, platform: 'youtube' }),
      visit({ date: '2026-10-17', clock: '23:30', active: 90, platform: 'youtube' }),
      visit({ date: TODAY, clock: '10:00', active: 60, platform: 'facebook' }),
    ];
    const runs = buildRuns(visits, 180_000);
    const week = buildWeekWeights(runs, TODAY, WIND_DOWN);
    expect(week).toHaveLength(7);
    expect(week[6]!.date).toBe(TODAY);
    expect(week[6]!.totalMs).toBe(60_000);

    const baseline = buildWeekdayBaseline(runs, TODAY);
    expect(baseline?.sampleDays).toBe(3);
    expect(baseline?.medianTotalMs).toBe(180_000);

    const anchor = personalCircadianAnchor(runs, TODAY);
    expect(anchor?.sampleDays).toBeGreaterThanOrEqual(4);
    expect(personalSittingThreshold(runs)).toBeUndefined();
  });

  test('witnessedQuietCoverage measures exact browser-open share across quiet gaps', () => {
    const v1 = visit({ date: TODAY, clock: '10:00', active: 60, platform: 'youtube' });
    const v2 = visit({ date: TODAY, clock: '12:00', active: 60, platform: 'youtube' });
    const runs = buildRuns([v1, v2], 180_000);
    const gapStart = runs[0]!.end;
    const gapEnd = runs[1]!.start;
    const mid = Math.round((gapStart + gapEnd) / 2);

    expect(witnessedQuietCoverage(runs, [{ from: gapStart, to: gapEnd }])?.meanWitnessed).toBeCloseTo(1, 2);
    expect(witnessedQuietCoverage(runs, [{ from: gapStart, to: mid }])?.meanWitnessed).toBeCloseTo(0.5, 2);
    expect(witnessedQuietCoverage(runs, [{ from: 0, to: 1000 }])?.meanWitnessed).toBe(0);
  });
});
