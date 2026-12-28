import { describe, expect, test } from 'bun:test';

import { concentration, dayEdges, dominantPlatforms, hourVector, hourVectorOn, nightShare, offlineWindows } from './nights';
import { at, visit } from './testSupport';

const D = '2026-10-18';

describe('hour vector and shares', () => {
  test('splits spans at hour boundaries and sums per hour', () => {
    const hours = hourVector([visit({ date: D, clock: '09:59:30', active: 60 }), visit({ date: D, clock: '22:00', active: 120 })]);
    expect(hours[9]).toBe(30_000);
    expect(hours[10]).toBe(30_000);
    expect(hours[22]).toBe(120_000);
    expect(nightShare(hours)).toBeCloseTo(120_000 / 180_000);
    expect(nightShare(new Array(24).fill(0))).toBeUndefined();
  });

  test('hourVectorOn keeps only one date', () => {
    const hours = hourVectorOn([visit({ date: D, clock: '23:59:30', active: 60 })], D);
    expect(hours[23]).toBe(30_000);
    expect(hours[0]).toBe(0);
  });

  test('concentration ranks the busiest hours', () => {
    const hours = new Array(24).fill(0);
    hours[22] = 50; hours[13] = 30; hours[21] = 15; hours[9] = 5;
    expect(concentration(hours)).toEqual({ share: 0.95, hours: [22, 13, 21] });
    expect(concentration(new Array(24).fill(0))).toBeUndefined();
  });

  test('dominant platform per hour', () => {
    const cells = dominantPlatforms([
      visit({ date: D, clock: '13:00', active: 100, platform: 'instagram' }),
      visit({ date: D, clock: '13:10', active: 200, platform: 'youtube' }),
    ], D);
    expect(cells[13]).toBe('youtube');
    expect(cells[14]).toBeUndefined();
  });
});

describe('offline windows', () => {
  test('last end of one day to first start of the next, unknown when a side is missing', () => {
    const visits = [
      visit({ date: '2026-10-16', clock: '23:30', active: 600 }),
      visit({ date: '2026-10-17', clock: '08:20', active: 60 }),
      visit({ date: '2026-10-17', clock: '22:00', active: 60 }),
    ];
    const edges = dayEdges(visits);
    expect(edges.get('2026-10-16')!.lastEnd).toBe(at('2026-10-16', '23:40'));
    const nights = offlineWindows(visits, '2026-10-16', '2026-10-19');
    expect(nights).toHaveLength(3);
    expect(nights[0]!.ms).toBe(at('2026-10-17', '08:20') - at('2026-10-16', '23:40'));
    expect(nights[1]!.ms).toBeUndefined();
    expect(nights[1]!.last).toBeDefined();
    expect(nights[1]!.first).toBeUndefined();
    expect(nights[2]!.ms).toBeUndefined();
  });

  test('a visit crossing midnight belongs to the day it started and leaves no negative window', () => {
    const visits = [
      visit({ date: '2026-10-16', clock: '23:50', active: 1_200 }),
      visit({ date: '2026-10-17', clock: '00:05', active: 60 }),
    ];
    const [night] = offlineWindows(visits, '2026-10-16', '2026-10-17');
    expect(night!.ms).toBeUndefined();
  });
});
