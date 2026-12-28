// Tests for the rules restored from v1: recurrence, returns, repeats, viewing, records, dayparts.

import { describe, expect, test } from 'bun:test';

import { addDays } from '../../shared/time';
import { daypartOf } from './dayparts';
import { applyRules, parseRules, serializeRules } from './filters';
import { queryRecords, DEFAULT_RECORDS_QUERY } from './records';
import { recurrence } from './recurrence';
import { repeats, returnCounts } from './returns';
import { buildRuns } from './runs';
import { at, burst, visit } from './testSupport';
import { viewing } from './viewing';

const D = '2026-10-18';

describe('recurrence', () => {
  test('a slot needs 3 days and 30% of recorded days; adjacent bins merge', () => {
    const visits = [];
    for (let back = 0; back < 10; back++) {
      const date = addDays(D, -back);
      if (back % 2 === 0) visits.push(visit({ date, clock: '22:10', active: 60 })); // 5 of 10 days, bin 44
      if (back % 2 === 0 && back < 6) visits.push(visit({ date, clock: '22:40', active: 60 })); // 3 days, bin 45, adjacent
      visits.push(visit({ date, clock: '09:00', active: 60 })); // every day, bin 18
      if (back === 1) visits.push(visit({ date, clock: '13:00', active: 60 })); // once
    }
    const result = recurrence(buildRuns(visits))!;
    expect(result.recordedDays).toBe(10);
    expect(result.slots).toEqual([
      { fromMin: 540, toMin: 570, days: 10 },
      { fromMin: 1320, toMin: 1380, days: 5 },
    ]);
  });

  test('fewer than 3 recorded days is unavailable', () => {
    expect(recurrence(buildRuns([visit({ date: D, clock: '09:00', active: 10 }), visit({ date: addDays(D, -1), clock: '09:00', active: 10 })]))).toBeUndefined();
  });
});

describe('returns and repeats', () => {
  test('returns count the next run within each horizon, with coverage', () => {
    const a = burst(D, '10:00', 3, 20); // ends ~10:01:06
    const b = burst(D, '10:05', 2, 20); // 4 min later: within 5, 15, 30
    const c = burst(D, '10:25', 2, 20); // 19 min after b: within 30 only
    const runs = buildRuns([...a, ...b, ...c]);
    const late = at(D, '12:00');
    const [five, fifteen, thirty] = returnCounts(runs, runs, late);
    expect(five).toMatchObject({ origins: 3, covered: 3, returns: 1, share: 1 / 3 });
    expect(fifteen).toMatchObject({ returns: 1 });
    expect(thirty).toMatchObject({ returns: 2 });
    const early = at(D, '10:33'); // only run a's 30-minute window has elapsed
    const partial = returnCounts(runs, runs, early)[2]!;
    expect(partial.covered).toBe(1);
    expect(partial.share).toBeUndefined();
  });

  test('targets past the range still count when provided', () => {
    const origin = buildRuns(burst(D, '23:50', 2, 20));
    const all = buildRuns([...burst(D, '23:50', 2, 20), ...burst('2026-10-19', '00:02', 2, 20)]);
    expect(returnCounts(origin, all, at('2026-10-19', '03:00'))[1]!.returns).toBe(1);
  });

  test('repeats are later visits of the same platform and reel', () => {
    const visits = [
      visit({ date: D, clock: '10:00', active: 10, reelId: 'r1' }),
      visit({ date: D, clock: '10:01', active: 10, reelId: 'r1' }),
      visit({ date: D, clock: '10:02', active: 10, reelId: 'r1', platform: 'instagram' }),
      visit({ date: D, clock: '11:00', active: 10, reelId: 'r1' }),
      visit({ date: D, clock: '11:01', active: 10 }),
    ];
    const result = repeats(visits);
    expect(result.count).toBe(2);
    expect(result.reels).toBe(1);
    expect(result.ids.has(visits[1]!.id)).toBe(true);
    expect(result.ids.has(visits[2]!.id)).toBe(false);
  });
});

describe('viewing', () => {
  test('buckets durations and completions, counts skips and unknowns', () => {
    const result = viewing([
      visit({ date: D, clock: '10:00', active: 2, video: 30 }),
      visit({ date: D, clock: '10:01', active: 20, video: 40 }),
      visit({ date: D, clock: '10:02', active: 45, video: 45 }),
      visit({ date: D, clock: '10:03', active: 90, video: 40 }),
      visit({ date: D, clock: '10:04', active: 150 }),
    ]);
    expect(result.durations.map((b) => b.youtube)).toEqual([1, 0, 1, 1, 1, 1]);
    expect(result.completions.map((b) => b.youtube)).toEqual([1, 1, 0, 1, 1]);
    expect(result.unknownCompletion).toBe(1);
    expect(result.quickSkips).toBe(1);
    expect(result.completed).toBe(5);
    expect(result.medianActiveMs).toBe(45_000);
  });
});

describe('records', () => {
  test('filters, sorts and paginates in that order', () => {
    const visits = Array.from({ length: 23 }, (_, i) => visit({ date: D, clock: `10:${String(i).padStart(2, '0')}`, active: i < 5 ? 2 : 10 + i, video: 30, platform: i % 2 ? 'instagram' : 'youtube' }));
    const page = queryRecords(visits, DEFAULT_RECORDS_QUERY);
    expect(page).toMatchObject({ total: 23, pages: 3, page: 0 });
    expect(page.rows[0]!.startedAt).toBe(at(D, '10:22'));
    const skips = queryRecords(visits, { ...DEFAULT_RECORDS_QUERY, quickSkipsOnly: true, platforms: new Set(['youtube']) });
    expect(skips.total).toBe(3);
    const byActive = queryRecords(visits, { ...DEFAULT_RECORDS_QUERY, sort: 'active', descending: false, pageSize: 25 });
    expect(byActive.rows[0]!.activeMs).toBe(2_000);
    expect(queryRecords(visits, { ...DEFAULT_RECORDS_QUERY, page: 99 }).page).toBe(2);
  });
});

describe('dayparts', () => {
  test('classifies by start hour and filters with OR inside a set', () => {
    expect(daypartOf(at(D, '05:59'))).toBe('night');
    expect(daypartOf(at(D, '06:00'))).toBe('morning');
    expect(daypartOf(at(D, '18:00'))).toBe('evening');
    const visits = [visit({ date: D, clock: '08:00', active: 1 }), visit({ date: D, clock: '14:00', active: 90, platform: 'instagram' }), visit({ date: D, clock: '23:00', active: 1 })];
    expect(applyRules(visits, [])).toHaveLength(3);
    expect(applyRules(visits, [{ field: 'daypart', operator: 'in', values: ['morning', 'evening'] }])).toHaveLength(2);
    expect(applyRules(visits, [{ field: 'platform', operator: 'in', values: ['instagram'] }, { field: 'daypart', operator: 'in', values: ['morning', 'afternoon'] }])).toHaveLength(1);
    expect(applyRules(visits, [{ field: 'platform', operator: 'notin', values: ['instagram'] }])).toHaveLength(2);
    expect(applyRules(visits, [{ field: 'active', operator: 'gte', values: ['1'] }])).toHaveLength(1);
    expect(applyRules(visits, [{ field: 'class', operator: 'in', values: ['skip'] }])).toHaveLength(2);
    expect(applyRules(visits, [{ field: 'active', operator: 'gte', values: [] }])).toHaveLength(3);
    const text = serializeRules([{ field: 'platform', operator: 'in', values: ['youtube', 'instagram'] }, { field: 'active', operator: 'lte', values: ['5'] }]);
    expect(text).toBe('platform:in:youtube,instagram;active:lte:5');
    expect(parseRules(text)).toEqual([{ field: 'platform', operator: 'in', values: ['youtube', 'instagram'] }, { field: 'active', operator: 'lte', values: ['5'] }]);
    expect(parseRules('platform:in:tiktok;bogus:in:x;class:notin:skip')).toEqual([{ field: 'platform', operator: 'in', values: [] }, { field: 'class', operator: 'notin', values: ['skip'] }]);
  });
});
