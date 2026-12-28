import { describe, expect, test } from 'bun:test';

import { rangeEndingAt, rangeOverlaps, summarizeDay, summarizeRange } from './summarize';
import { emptyRollup, type DayRollup } from '../shared/visit';

function row(date: string, platform: DayRollup['platform'], hours: Record<number, number>, visits: number): DayRollup {
  const rollup = emptyRollup(date, platform);
  for (const [hour, minutes] of Object.entries(hours)) {
    rollup.hourMs[Number(hour)] = minutes * 60_000;
  }
  rollup.activeMs = rollup.hourMs.reduce((sum, ms) => sum + ms, 0);
  rollup.visits = visits;
  return rollup;
}

describe('ranges', () => {
  test('end at the anchor and span the kind', () => {
    expect(rangeEndingAt('day', '2026-10-18')).toEqual({ fromDate: '2026-10-18', toDate: '2026-10-18' });
    expect(rangeEndingAt('7d', '2026-10-18')).toEqual({ fromDate: '2026-10-12', toDate: '2026-10-18' });
    expect(rangeEndingAt('30d', '2026-10-18')).toEqual({ fromDate: '2026-09-19', toDate: '2026-10-18' });
  });

  test('overlap is inclusive', () => {
    const range = { fromDate: '2026-10-12', toDate: '2026-10-18' };
    expect(rangeOverlaps(range, ['2026-10-12'])).toBe(true);
    expect(rangeOverlaps(range, ['2026-10-18'])).toBe(true);
    expect(rangeOverlaps(range, ['2026-10-11', '2026-10-19'])).toBe(false);
    expect(rangeOverlaps(range, [])).toBe(false);
  });
});

describe('summarizeDay', () => {
  test('stacks platforms per hour and totals them', () => {
    const days = [
      row('2026-10-18', 'youtube', { 8: 4, 22: 7 }, 18),
      row('2026-10-18', 'instagram', { 12: 9, 22: 8 }, 31),
      row('2026-10-17', 'facebook', { 17: 3 }, 4),
    ];
    const day = summarizeDay('2026-10-18', days);
    expect(day.columns[8]).toEqual({ youtube: 240_000, instagram: 0, facebook: 0 });
    expect(day.columns[22]).toEqual({ youtube: 420_000, instagram: 480_000, facebook: 0 });
    expect(day.columns[17]).toEqual({ youtube: 0, instagram: 0, facebook: 0 });
    expect(day.visits).toBe(49);
    expect(day.activeMs).toBe(28 * 60_000);
    expect(day.totals.facebook).toEqual({ visits: 0, activeMs: 0 });
  });

  test('an unknown day is all zeros', () => {
    const day = summarizeDay('2026-10-01', []);
    expect(day.visits).toBe(0);
    expect(day.columns).toHaveLength(24);
  });
});

describe('summarizeRange', () => {
  test('one row per date, shared max column, range totals', () => {
    const days = [
      row('2026-10-12', 'youtube', { 9: 2 }, 3),
      row('2026-10-15', 'instagram', { 21: 9 }, 12),
      row('2026-10-15', 'youtube', { 21: 3 }, 4),
    ];
    const summary = summarizeRange({ fromDate: '2026-10-12', toDate: '2026-10-18' }, days);
    expect(summary.rows.map((r) => r.date)).toEqual(['2026-10-12', '2026-10-13', '2026-10-14', '2026-10-15', '2026-10-16', '2026-10-17', '2026-10-18']);
    expect(summary.maxColumnMs).toBe(12 * 60_000);
    expect(summary.visits).toBe(19);
    expect(summary.activeMs).toBe(14 * 60_000);
    expect(summary.totals.youtube).toEqual({ visits: 7, activeMs: 5 * 60_000 });
  });
});
