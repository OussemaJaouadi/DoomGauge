// Unit tests for pure Behavioral BI analysis: deduced sitting states & boundaries, survival curve
// escape-velocity knee, 7x24 vulnerability matrix, 3-node Gateway->Sink flow, next-day tax,
// overlapping/midnight focus stretches, and piecewise wind-down track alignment.

import { describe, expect, test } from 'bun:test';

import { DEEP_PULL_MS } from '../../shared/mirror';
import { localMidnight } from '../../shared/time';
import { buildNextDayTax, buildPlatformFlow, buildSurvivalCurve, buildVulnerabilityMatrix } from './patterns';
import { buildRuns } from './runs';
import { buildDayFocusStretches, classifySittingState, isHuntingSitting, windDownTrackPct } from './sittingState';
import { measureSitting } from './sittingWeight';
import { burst, visit } from './testSupport';
import { groupRunsByDate } from './weight';

describe('Behavioral BI patterns', () => {
  test('classifies hunting, tunnel, fragmented, and clean states and enforces dual-clause boundaries', () => {
    const clean = [visit({ date: '2026-10-18', clock: '10:00', active: 45, video: 45, platform: 'facebook' })];
    const rebound = [visit({ date: '2026-10-18', clock: '10:07', active: 40, video: 45, platform: 'facebook' })];
    // Edge: only 2 visits (100% skips) must NOT trigger hunting because total < 3.
    const twoSkips = burst('2026-10-18', '12:00', 2, 2, { video: 30, platform: 'youtube' });
    const hunting = burst('2026-10-18', '14:00', 6, 2, { video: 30, platform: 'youtube' });
    // Deep pull with 50% skips: isHuntingSitting is true, yet classifySittingState prioritizes tunnel.
    const tunnel = [
      ...burst('2026-10-18', '22:00', 18, 55, { video: 45, platform: 'instagram' }),
      ...burst('2026-10-18', '22:18', 18, 2, { video: 30, platform: 'instagram' }),
    ];

    const runs = buildRuns([...clean, ...rebound, ...twoSkips, ...hunting, ...tunnel]);
    const weights = runs.map((r) => measureSitting(r, 23 * 60, DEEP_PULL_MS));
    expect(weights.map(classifySittingState)).toEqual(['clean', 'fragmented', 'clean', 'hunting', 'tunnel']);
    expect(isHuntingSitting(weights[2]!)).toBe(false);
    expect(isHuntingSitting(weights[3]!)).toBe(true);
    expect(isHuntingSitting(weights[4]!)).toBe(true);

    // Exact blur-clause flip: 4 fast skips with blur=5 stays clean; blur=6 flips to hunting.
    const base = weights[0]!;
    expect(isHuntingSitting({ ...base, watchedCount: 8, fastSkips: 4, longestBlur: 5 })).toBe(false);
    expect(isHuntingSitting({ ...base, watchedCount: 8, fastSkips: 4, longestBlur: 6 })).toBe(true);
  });

  test('survival curve computes exact suffix counts, escape-velocity knee, and omits tautological knee when tunnels are rare', () => {
    const visits = [
      ...burst('2026-10-12', '10:00', 3, 40, { video: 40 }),
      ...burst('2026-10-13', '10:00', 3, 40, { video: 40 }),
      ...burst('2026-10-14', '10:00', 3, 40, { video: 40 }),
      ...burst('2026-10-15', '10:00', 3, 40, { video: 40 }),
      ...burst('2026-10-16', '22:00', 20, 50, { video: 45 }),
      ...burst('2026-10-17', '22:00', 20, 50, { video: 45 }),
      ...burst('2026-10-18', '22:00', 20, 50, { video: 45 }),
    ];
    const curve = buildSurvivalCurve(buildRuns(visits));
    expect(curve.totalRuns).toBe(7);
    expect(curve.points[2]!.count).toBe(7);
    expect(curve.points[3]!.count).toBe(3);
    expect(curve.points[5]!.count).toBe(3);
    expect(curve.kneeMin).toBe(3);
    expect(curve.tunnelAfterKneeShare).toBe(1);

    // 7 short breaks + 0 tunnels -> kneeMin must remain undefined (never fallback to 14m).
    const noPulls = Array.from({ length: 7 }, (_, i) =>
      burst(`2026-10-${String(12 + i).padStart(2, '0')}`, '10:00', 6, 45, { video: 45 }),
    ).flat();
    expect(buildSurvivalCurve(buildRuns(noPulls)).kneeMin).toBeUndefined();
  });

  test('platform flow separates gateway entry from deep-pull sink and counts directed hops', () => {
    const visits = [
      ...burst('2026-10-18', '21:00', 2, 60, { video: 60, platform: 'youtube' }),
      ...burst('2026-10-18', '21:02', 16, 60, { video: 60, platform: 'instagram' }),
    ];
    const flow = buildPlatformFlow(buildRuns(visits));
    expect(flow.totalHops).toBe(1);
    expect(flow.links).toEqual([{ from: 'youtube', to: 'instagram', count: 1 }]);
    const yt = flow.nodes.find((n) => n.platform === 'youtube')!;
    const ig = flow.nodes.find((n) => n.platform === 'instagram')!;
    expect(yt.entryShare).toBe(1);
    expect(yt.pullShare).toBeCloseTo(2 / 18, 4);
    expect(ig.pullShare).toBeCloseTo(16 / 18, 4);
  });

  test('vulnerability matrix locates exact weekday/hour/state cells and next-day tax handles wind-down off', () => {
    // 2026-10-17 = Saturday (weekday 5), 2026-10-18 = Sunday (weekday 6), 2026-10-19 = Monday (weekday 0)
    const visits = [
      ...burst('2026-10-17', '23:15', 6, 40, { video: 40, platform: 'instagram' }),
      ...burst('2026-10-18', '14:00', 8, 2, { video: 30, platform: 'youtube' }),
      ...burst('2026-10-19', '15:00', 4, 45, { video: 45, platform: 'youtube' }),
    ];
    const runs = buildRuns(visits);
    const matrix = buildVulnerabilityMatrix(runs, 23 * 60);
    const sun14 = matrix.cells.find((c) => c.weekday === 6 && c.hour === 14)!;
    const mon15 = matrix.cells.find((c) => c.weekday === 0 && c.hour === 15)!;
    expect(sun14.count).toBe(1);
    expect(sun14.dominant).toBe('hunting');
    expect(mon15.count).toBe(1);
    expect(mon15.dominant).toBe('clean');

    const byDate = groupRunsByDate(runs);
    const tax = buildNextDayTax(byDate, 23 * 60);
    expect(tax.windDownEnabled).toBe(true);
    expect(tax.late).toHaveLength(1);
    expect(tax.late[0]!.nextSkipShare).toBe(1);
    expect(tax.calm).toHaveLength(1);
    expect(tax.calm[0]!.nextSkipShare).toBe(0);
    expect(buildNextDayTax(byDate, 0).windDownEnabled).toBe(false);
  });

  test('focus stretches merge overlapping uptime windows and clip midnight spans without double-counting', () => {
    const dayStart = localMidnight('2026-10-18').getTime();
    // Overlapping windows: 09:00-11:00 and 10:00-13:00 -> union is 09:00-13:00 (4h).
    // Plus a midnight-spanning window starting at 23:00 the prior day -> 01:00 (1h clipped to day).
    const uptime = [
      { from: dayStart - 3600_000, to: dayStart + 3600_000 },
      { from: dayStart + 9 * 3600_000, to: dayStart + 11 * 3600_000 },
      { from: dayStart + 10 * 3600_000, to: dayStart + 13 * 3600_000 },
    ];
    const runs = buildRuns([visit({ date: '2026-10-18', clock: '10:00', active: 300, video: 60 })]);
    const summary = buildDayFocusStretches(runs, uptime, '2026-10-18');
    // 00:00-01:00 (60m), 09:00-10:00 (60m), 10:05-13:00 (175m) -> total = 295m (zero double-counting).
    expect(summary.stretches).toHaveLength(3);
    expect(summary.longestMs).toBe(175 * 60_000);
    expect(summary.totalQuietMs).toBe(295 * 60_000);
  });

  test('windDownTrackPct interpolates piecewise across 30m (22:00-00:00) and 60m (00:00-04:00) segments', () => {
    expect(windDownTrackPct(22 * 60)).toBe(0);
    expect(windDownTrackPct(22 * 60 + 30)).toBeCloseTo(12.5, 4);
    expect(windDownTrackPct(23 * 60)).toBeCloseTo(25, 4);
    expect(windDownTrackPct(0)).toBeCloseTo(50, 4);
    expect(windDownTrackPct(24 * 60)).toBeCloseTo(50, 4);
    expect(windDownTrackPct(30)).toBeCloseTo(56.25, 4);
    expect(windDownTrackPct(60)).toBeCloseTo(62.5, 4);
    expect(windDownTrackPct(4 * 60)).toBe(100);
    expect(windDownTrackPct(21 * 60 + 30)).toBeUndefined();
    expect(windDownTrackPct(4 * 60 + 30)).toBeUndefined();
  });
});
