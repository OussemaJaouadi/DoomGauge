import { expect, test } from 'bun:test';

import { buildRollupsExport, buildVisitsExport, exportFilename } from './exportJson';
import { emptyRollup, type Visit } from '../shared/visit';

const AT = 1_760_000_000_000;
const RANGE = { fromDate: '2026-10-12', toDate: '2026-10-18' };

test('rollup export is a minified envelope with the range and rows, empty rows allowed', () => {
  const empty = buildRollupsExport([], RANGE, AT, 'Africa/Tunis');
  expect(empty.includes('\n')).toBe(false);
  expect(JSON.parse(empty)).toEqual({ schema: 1, kind: 'rollups', exportedAt: AT, timeZone: 'Africa/Tunis', fromDate: '2026-10-12', toDate: '2026-10-18', rows: [] });
  const one = JSON.parse(buildRollupsExport([emptyRollup('2026-10-18', 'youtube')], RANGE, AT, 'UTC'));
  expect(one.rows).toEqual([emptyRollup('2026-10-18', 'youtube')]);
});

test('visit export carries the visits unchanged and no range', () => {
  const visit: Visit = {
    id: '3b241101-e2bb-4255-8caf-4136c566a962', platform: 'instagram', reelId: 'r1',
    startedAt: AT, endedOffset: 9_000, activeMs: 8_000, spans: [{ from: 0, to: 8_000 }], videoMs: 12_000, revision: 3, status: 'completed',
  };
  const parsed = JSON.parse(buildVisitsExport([visit], AT, 'UTC'));
  expect(parsed).toEqual({ schema: 1, kind: 'visits', exportedAt: AT, timeZone: 'UTC', rows: [visit] });
  expect('fromDate' in parsed).toBe(false);
});

test('filenames name the kind and the date', () => {
  expect(exportFilename('rollups', '2026-10-18')).toBe('doomgauge-rollups-2026-10-18.json');
  expect(exportFilename('visits', '2026-10-18')).toBe('doomgauge-visits-2026-10-18.json');
});
