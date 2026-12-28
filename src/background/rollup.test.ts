import { describe, expect, test } from 'bun:test';

import { applyDelta, contributions } from './rollup';
import { visitFixture } from './testSupport';
import { emptyRollup, type Visit } from '../shared/visit';

function local(year: number, month: number, day: number, hour: number, minute = 0, second = 0): number {
  return new Date(year, month - 1, day, hour, minute, second).getTime();
}

describe('contributions', () => {
  test('puts counts on the start day and time into the hour buckets', () => {
    const visit = visitFixture({ startedAt: local(2026, 10, 18, 14, 10), spans: [{ from: 0, to: 5_000 }, { from: 6_000, to: 9_000 }], activeMs: 8_000 });
    const [delta, ...rest] = contributions(visit);
    expect(rest).toEqual([]);
    expect(delta).toMatchObject({ date: '2026-10-18', platform: 'youtube', visits: 1, completed: 0, quickSkips: 0, activeMs: 8_000 });
    expect(delta!.hourMs[14]).toBe(8_000);
    expect(delta!.hourMs.reduce((sum, ms) => sum + ms, 0)).toBe(8_000);
  });

  test('splits time across midnight but counts the visit once on its start day', () => {
    const visit = visitFixture({
      startedAt: local(2026, 10, 18, 23, 59, 30),
      endedOffset: 60_000,
      spans: [{ from: 0, to: 60_000 }],
      activeMs: 60_000,
      status: 'completed',
    });
    const deltas = contributions(visit);
    expect(deltas.map((delta) => delta.date)).toEqual(['2026-10-18', '2026-10-19']);
    expect(deltas[0]).toMatchObject({ visits: 1, completed: 1, activeMs: 30_000 });
    expect(deltas[0]!.hourMs[23]).toBe(30_000);
    expect(deltas[1]).toMatchObject({ visits: 0, completed: 0, quickSkips: 0, activeMs: 30_000 });
    expect(deltas[1]!.hourMs[0]).toBe(30_000);
  });

  test('classifies quick skips only for completed visits under three seconds', () => {
    const base = { spans: [{ from: 0, to: 2_999 }], activeMs: 2_999, endedOffset: 2_999 };
    expect(contributions(visitFixture({ ...base, status: 'completed' }))[0]!.quickSkips).toBe(1);
    expect(contributions(visitFixture({ ...base, status: 'open' }))[0]!.quickSkips).toBe(0);
    expect(contributions(visitFixture({ ...base, status: 'interrupted' }))[0]!.quickSkips).toBe(0);
    expect(contributions(visitFixture({ spans: [{ from: 0, to: 3_000 }], activeMs: 3_000, endedOffset: 3_000, status: 'completed' }))[0]!.quickSkips).toBe(0);
  });

  test('a visit with no active time still counts', () => {
    const delta = contributions(visitFixture({ spans: [], activeMs: 0, endedOffset: 500 }));
    expect(delta).toHaveLength(1);
    expect(delta[0]).toMatchObject({ visits: 1, activeMs: 0 });
  });
});

describe('applyDelta', () => {
  test('adding then removing a contribution restores the rollup exactly', () => {
    let seed = 42;
    const random = () => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed / 2_147_483_648;
    };
    for (let round = 0; round < 50; round++) {
      const start = local(2026, 10, 18, Math.floor(random() * 24), Math.floor(random() * 60));
      const spans: Visit['spans'] = [];
      let cursor = 0;
      for (let count = Math.floor(random() * 5); count > 0; count--) {
        const from = cursor + Math.floor(random() * 60_000);
        const to = from + 1 + Math.floor(random() * 3_600_000);
        spans.push({ from, to });
        cursor = to;
      }
      const activeMs = spans.reduce((sum, span) => sum + span.to - span.from, 0);
      const statuses = ['open', 'completed', 'interrupted'] as const;
      const visit = visitFixture({ startedAt: start, spans, activeMs, endedOffset: cursor + 1, status: statuses[Math.floor(random() * 3)] });
      for (const delta of contributions(visit)) {
        const original = emptyRollup(delta.date, delta.platform);
        original.visits = 5;
        original.activeMs = 123_456;
        original.hourMs[3] = 123_456;
        const roundTrip = applyDelta(applyDelta(original, delta, 1), delta, -1);
        expect(roundTrip).toEqual(original);
      }
    }
  });
});
