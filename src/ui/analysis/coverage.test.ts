import { describe, expect, test } from 'bun:test';

import { coveredFraction, isCovered, witnessNights } from './coverage';
import { offlineWindows } from './nights';
import { returnCounts } from './returns';
import { buildRuns } from './runs';
import { at, burst, visit } from './testSupport';

const D = '2026-10-18';

describe('coverage', () => {
  test('fraction of an interval inside uptime windows', () => {
    const windows = [{ from: 0, to: 100 }, { from: 200, to: 300 }];
    expect(coveredFraction(windows, 50, 250)).toBeCloseTo(0.5);
    expect(coveredFraction(windows, 0, 100)).toBe(1);
    expect(coveredFraction(windows, 120, 180)).toBe(0);
    expect(coveredFraction([], 5, 5)).toBe(1);
    expect(isCovered(windows, 0, 100)).toBe(true);
    expect(isCovered(windows, 0, 110)).toBe(false);
  });

  test('a return window the browser did not witness is not covered', () => {
    const runs = buildRuns(burst(D, '10:00', 3, 20));
    const end = runs[0]!.end;
    const late = at(D, '12:00');
    const witnessed = [{ from: at(D, '09:00'), to: at(D, '11:00') }];
    const closed = [{ from: at(D, '09:00'), to: end + 60_000 }];
    expect(returnCounts(runs, runs, late, witnessed)[2]!.covered).toBe(1);
    expect(returnCounts(runs, runs, late, closed)[2]!.covered).toBe(0);
    expect(returnCounts(runs, runs, late)[2]!.covered).toBe(1);
  });

  test('nights carry the share of the gap the browser was open for', () => {
    const visits = [visit({ date: D, clock: '23:00', active: 60 }), visit({ date: '2026-10-19', clock: '09:00', active: 60 })];
    const nights = witnessNights(offlineWindows(visits, D, '2026-10-19'), [{ from: at(D, '22:00'), to: at('2026-10-19', '00:00') }, { from: at('2026-10-19', '08:00'), to: at('2026-10-19', '12:00') }]);
    expect(nights[0]!.witnessed).toBeCloseTo((59 + 60) / (10 * 60 - 1), 1);
  });
});
