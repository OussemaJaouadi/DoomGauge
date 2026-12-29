import { expect, test } from 'bun:test';

import { parseArchivedVisit } from '../shared/parseVisit';
import { emptyRollup, type Visit } from '../shared/visit';
import { buildRollupsExport, buildVisitsExport } from './exportJson';

const AT = 1_760_000_000_000;
const RANGE = { fromDate: '2026-10-12', toDate: '2026-10-18' };

test('exported visits JSON round-trips through parseArchivedVisit with every v3 field intact', () => {
  const visit: Visit = {
    id: '3b241101-e2bb-4255-8caf-4136c566a962',
    platform: 'instagram',
    reelId: 'r1',
    startedAt: Date.UTC(2024, 2, 10, 12, 0, 0),
    endedOffset: 9_000,
    activeMs: 8_000,
    spans: [{ from: 0, to: 8_000 }],
    videoMs: 12_000,
    revision: 3,
    status: 'completed',
    passes: 2,
    back: true,
    entry: 'feed',
    endCause: 'closed',
    rate: 1.5,
    mutedMs: 4_000,
    loops: 1,
    seeks: 2,
    switchBurst: 7,
    returnedSameTab: true,
  };
  const json = buildVisitsExport([visit], AT, 'UTC');
  const envelope = JSON.parse(json) as { schema: number; kind: string; rows: unknown[] };
  expect(envelope.schema).toBe(1);
  expect(envelope.kind).toBe('visits');
  expect(parseArchivedVisit(envelope.rows[0], AT)).toEqual(visit);
});

test('rollup export is minified and preserves date range metadata', () => {
  const json = buildRollupsExport([emptyRollup('2026-10-18', 'youtube')], RANGE, AT, 'Africa/Tunis');
  expect(json.includes('\n')).toBe(false);
  expect(JSON.parse(json)).toMatchObject({ schema: 1, kind: 'rollups', fromDate: '2026-10-12', toDate: '2026-10-18', timeZone: 'Africa/Tunis' });
});
