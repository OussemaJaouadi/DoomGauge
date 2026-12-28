import { describe, expect, test } from 'bun:test';

import { createChangeBroadcaster, readRollups, readVisits } from './readActivity';
import { freshDatabase, putAll, storedFixture } from './testSupport';
import { emptyRollup } from '../shared/visit';

describe('readRollups', () => {
  test('returns rows inside the inclusive range for every platform', async () => {
    const database = freshDatabase();
    await putAll(database.open, 'rollups', [
      emptyRollup('2026-10-11', 'youtube'),
      emptyRollup('2026-10-12', 'facebook'),
      emptyRollup('2026-10-12', 'youtube'),
      emptyRollup('2026-10-18', 'instagram'),
      emptyRollup('2026-10-19', 'youtube'),
    ]);
    const rows = await readRollups(database.open, '2026-10-12', '2026-10-18');
    expect(rows.map((row) => `${row.date}|${row.platform}`)).toEqual([
      '2026-10-12|facebook',
      '2026-10-12|youtube',
      '2026-10-18|instagram',
    ]);
  });

  test('an empty range is an empty array, not an error', async () => {
    const database = freshDatabase();
    expect(await readRollups(database.open, '2026-10-01', '2026-10-31')).toEqual([]);
  });
});

describe('readVisits', () => {
  test('pages in (startedAt, id) order without skipping ties and strips the envelope', async () => {
    const database = freshDatabase();
    const base = 1_760_000_000_000;
    const stored = [
      storedFixture({ startedAt: base + 2_000 }),
      storedFixture({ startedAt: base }),
      storedFixture({ startedAt: base + 1_000 }),
      storedFixture({ startedAt: base + 1_000 }),
      storedFixture({ startedAt: base + 1_000 }),
    ];
    await putAll(database.open, 'visits', stored);
    const first = await readVisits(database.open, undefined, 2);
    expect(first).toHaveLength(2);
    const second = await readVisits(database.open, { startedAt: first[1]!.startedAt, id: first[1]!.id }, 2);
    expect(second).toHaveLength(2);
    const third = await readVisits(database.open, { startedAt: second[1]!.startedAt, id: second[1]!.id }, 2);
    expect(third).toHaveLength(1);
    const all = [...first, ...second, ...third];
    expect(new Set(all.map((visit) => visit.id)).size).toBe(5);
    expect(all.map((visit) => visit.startedAt)).toEqual([base, base + 1_000, base + 1_000, base + 1_000, base + 2_000]);
    for (const visit of all) {
      expect(Object.keys(visit).sort()).toEqual(['activeMs', 'endedOffset', 'id', 'platform', 'reelId', 'revision', 'spans', 'startedAt', 'status']);
    }
    expect(await readVisits(database.open, { startedAt: base + 2_000, id: all[4]!.id }, 2)).toEqual([]);
  });

  test('a window limits by start time, half-open at the end, and composes with the cursor', async () => {
    const database = freshDatabase();
    const base = 1_760_000_000_000;
    await putAll(database.open, 'visits', [0, 1_000, 2_000, 3_000].map((offset) => storedFixture({ startedAt: base + offset })));
    const inside = await readVisits(database.open, undefined, 10, { fromMs: base + 1_000, toMs: base + 3_000 });
    expect(inside.map((visit) => visit.startedAt)).toEqual([base + 1_000, base + 2_000]);
    const after = { startedAt: inside[0]!.startedAt, id: inside[0]!.id };
    expect((await readVisits(database.open, after, 10, { fromMs: base, toMs: base + 3_000 })).map((visit) => visit.startedAt)).toEqual([base + 2_000]);
  });

  test('an empty store is an empty page', async () => {
    const database = freshDatabase();
    expect(await readVisits(database.open, undefined, 10)).toEqual([]);
  });

  test('preserves shape-2 fields while still stripping the background envelope', async () => {
    const database = freshDatabase();
    const stored = storedFixture({
      videoMs: 30_000,
      passes: 4,
      back: true,
      entry: 'feed',
      endCause: 'next',
      rate: 1.5,
      mutedMs: 2_000,
    });
    await putAll(database.open, 'visits', [stored]);
    const [visit] = await readVisits(database.open, undefined, 10);
    expect(visit).toMatchObject({
      id: stored.id,
      videoMs: 30_000,
      passes: 4,
      back: true,
      entry: 'feed',
      endCause: 'next',
      rate: 1.5,
      mutedMs: 2_000,
    });
    expect('tabId' in visit!).toBe(false);
    expect('documentId' in visit!).toBe(false);
    expect('receivedAt' in visit!).toBe(false);
  });
});

describe('createChangeBroadcaster', () => {
  test('coalesces a burst into one sorted, de-duplicated message', async () => {
    const sent: unknown[] = [];
    const broadcaster = createChangeBroadcaster((message) => sent.push(message), 10);
    broadcaster.notify(['2026-10-18']);
    broadcaster.notify(['2026-10-17', '2026-10-18']);
    broadcaster.notify([]);
    expect(sent).toEqual([]);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(sent).toEqual([{ type: 'activity:changed', dates: ['2026-10-17', '2026-10-18'] }]);
  });

  test('flush sends immediately and an empty flush sends nothing', () => {
    const sent: unknown[] = [];
    const broadcaster = createChangeBroadcaster((message) => sent.push(message), 1_000);
    broadcaster.flush();
    broadcaster.notify(['2026-10-18']);
    broadcaster.flush();
    broadcaster.flush();
    expect(sent).toEqual([{ type: 'activity:changed', dates: ['2026-10-18'] }]);
  });
});
