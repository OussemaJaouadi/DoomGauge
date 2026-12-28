import { describe, expect, test } from 'bun:test';

import { ANATOMY_MIN_MS, aggregateAnatomy, hopPositionCounts, runAnatomy } from './anatomy';
import { buildRuns } from './runs';
import { burst, visit } from './testSupport';

const D = '2026-10-18';

describe('runAnatomy', () => {
  test('first third is slow and complete, last third fast and skippy', () => {
    const slow = burst(D, '10:00:00', 2, 60, { video: 60, gapSeconds: 1 }); // 0..122 s
    const fast = [
      visit({ date: D, clock: '10:04:00', active: 2, video: 30 }),
      visit({ date: D, clock: '10:04:05', active: 2, video: 30 }),
      visit({ date: D, clock: '10:04:10', active: 10, video: 30 }),
    ];
    const run = buildRuns([...slow, ...fast])[0]!;
    expect(run.wallMs).toBeGreaterThanOrEqual(ANATOMY_MIN_MS);
    const anatomy = runAnatomy(run)!;
    expect(anatomy.first.completion).toBeCloseTo(1);
    expect(anatomy.first.skipShare).toBe(0);
    expect(anatomy.last.skipShare).toBeCloseTo(2 / 3);
    expect(anatomy.last.pace).toBeGreaterThan(anatomy.first.pace);
  });

  test('short runs have no anatomy', () => {
    const run = buildRuns(burst(D, '10:00', 3, 10))[0]!;
    expect(runAnatomy(run)).toBeUndefined();
    expect(aggregateAnatomy([run])).toBeUndefined();
  });

  test('aggregate averages over eligible runs and counts them', () => {
    const one = buildRuns([...burst(D, '10:00:00', 2, 60, { video: 60, gapSeconds: 1 }), visit({ date: D, clock: '10:04:00', active: 2, video: 30 })]);
    const two = buildRuns([...burst(D, '12:00:00', 2, 60, { video: 60, gapSeconds: 1 }), visit({ date: D, clock: '12:04:00', active: 30, video: 30 })]);
    const aggregate = aggregateAnatomy([...one, ...two])!;
    expect(aggregate.runs).toBe(2);
    expect(aggregate.last.skipShare).toBeCloseTo(0.5);
  });
});

test('hop positions fall into thirds', () => {
  const run = buildRuns([
    visit({ date: D, clock: '10:00:00', active: 100, platform: 'youtube' }),
    visit({ date: D, clock: '10:01:45', active: 100, platform: 'instagram' }),
    visit({ date: D, clock: '10:03:30', active: 100, platform: 'facebook' }),
  ])[0]!;
  // wall 310 s: hops at 105 s (0.34, middle) and 210 s (0.68, last)
  expect(hopPositionCounts([run])).toEqual([0, 1, 1]);
});
