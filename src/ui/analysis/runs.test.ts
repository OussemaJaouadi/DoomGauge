import { describe, expect, test } from 'bun:test';

import { RUN_GAP_MS, buildRuns, endingCounts, firstPlatformCounts, gapMedian, longestRun, reboundCount } from './runs';
import { at, burst, visit } from './testSupport';

const D = '2026-10-18';

describe('buildRuns', () => {
  test('chains visits across platforms when the gap is at most the threshold', () => {
    const a = visit({ date: D, clock: '10:00:00', active: 60, platform: 'youtube' });
    const b = visit({ date: D, clock: '10:03:59', active: 30, platform: 'instagram' }); // 2m59s after a ends
    const c = visit({ date: D, clock: '10:07:30', active: 30, platform: 'instagram' }); // 3m01s after b ends
    const runs = buildRuns([c, a, b]);
    expect(runs).toHaveLength(2);
    expect(runs[0]!.visits.map((v) => v.id)).toEqual([a.id, b.id]);
    expect(runs[0]!.platforms).toEqual(['youtube', 'instagram']);
    expect(runs[0]!.hops).toHaveLength(1);
    expect(runs[0]!.wallMs).toBe(at(D, '10:04:29') - at(D, '10:00:00'));
    expect(runs[0]!.activeMs).toBe(90_000);
    expect(runs[1]!.visits).toHaveLength(1);
  });

  test('an exact threshold gap continues the run; the run end is the latest visit end', () => {
    const a = visit({ date: D, clock: '10:00:00', active: 10, dwell: 120 });
    const b = visit({ date: D, clock: '10:00:30', active: 5 });
    const c = visit({ date: D, clock: '10:05:00', active: 5 }); // exactly 180 s after a ends at 10:02:00
    const runs = buildRuns([a, b, c], RUN_GAP_MS);
    expect(runs).toHaveLength(1);
    expect(runs[0]!.end).toBe(at(D, '10:05:05'));
  });

  test('ending, open now, rebound and same-day gap', () => {
    const run1 = burst(D, '09:00', 3, 20, { video: 20 });
    const run2 = [visit({ date: D, clock: '09:10', active: 2, video: 30 })]; // 9 min later: rebound, ends on a skip
    const run3 = [visit({ date: D, clock: '12:00', active: 15, status: 'open' })];
    const next = [visit({ date: '2026-10-19', clock: '00:05', active: 15 })];
    const runs = buildRuns([...run1, ...run2, ...run3, ...next]);
    expect(runs).toHaveLength(4);
    expect(runs[0]!.ending).toBe('full');
    expect(runs[0]!.rebound).toBe(true);
    expect(runs[1]!.ending).toBe('skip');
    expect(runs[1]!.rebound).toBe(false);
    expect(runs[2]!.openNow).toBe(true);
    expect(runs[2]!.gapToNextMs).toBeUndefined();
    expect(runs[0]!.gapToNextMs).toBe(at(D, '09:10') - runs[0]!.end);
    expect(reboundCount(runs)).toBe(1);
    expect(endingCounts(runs)).toMatchObject({ full: 1, skip: 1, open: 1, skim: 1 });
    expect(firstPlatformCounts(runs)).toEqual({ youtube: 4, instagram: 0, facebook: 0, tiktok: 0 });
  });

  test('gap median uses same-day gaps only; longest run is by active time', () => {
    const runs = buildRuns([
      visit({ date: D, clock: '08:00', active: 10 }),
      visit({ date: D, clock: '09:00', active: 50 }),
      visit({ date: D, clock: '11:00', active: 20 }),
      visit({ date: '2026-10-19', clock: '01:00', active: 5 }),
    ]);
    expect(gapMedian(runs)).toBe(((at(D, '09:00') - at(D, '08:00:10')) + (at(D, '11:00') - at(D, '09:00:50'))) / 2);
    expect(longestRun(runs)!.activeMs).toBe(50_000);
    expect(buildRuns([])).toEqual([]);
    expect(gapMedian([])).toBeUndefined();
  });

  test('hop position is a fraction of wall time', () => {
    const a = visit({ date: D, clock: '10:00:00', active: 100, platform: 'youtube' });
    const b = visit({ date: D, clock: '10:01:40', active: 100, platform: 'instagram' });
    const run = buildRuns([a, b])[0]!;
    expect(run.hops[0]!.at).toBeCloseTo(0.5);
    expect(run.hops[0]).toMatchObject({ from: 'youtube', to: 'instagram' });
  });
});
