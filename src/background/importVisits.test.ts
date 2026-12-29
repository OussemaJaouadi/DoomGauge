// Tests for local data ownership: JSON backup/restore round-trip, deduplication & revision rules,
// corrupt-row isolation, and single-sitting delete with rollup recomputation.

import { describe, expect, test } from 'bun:test';

import { deleteVisits, importVisits, readStoreStats } from './importVisits';
import { NOW, freshDatabase, readAll, visitFixture } from './testSupport';
import type { DayRollup, StoredVisit } from '../shared/visit';

describe('importVisits & deleteVisits', () => {
  test('merges valid rows, upgrades higher revisions, never downgrades completed->open, and skips corrupt rows', async () => {
    const db = freshDatabase();
    const base = visitFixture({
      startedAt: Date.UTC(2025, 6, 10, 15, 0, 0),
      activeMs: 4_000,
      endedOffset: 4_000,
      spans: [{ from: 0, to: 4_000 }],
      revision: 2,
      status: 'open',
      loops: 2,
      seeks: 1,
      switchBurst: 6,
      returnedSameTab: true,
    });

    const first = await importVisits(db.open, [base, { id: 'bad' }, null], NOW);
    expect(first.summary).toEqual({ added: 1, updated: 0, skipped: 2 });

    // Higher revision + completed replaces open.
    const completed = { ...base, revision: 4, activeMs: 8_000, endedOffset: 8_000, spans: [{ from: 0, to: 8_000 }], status: 'completed' as const };
    const second = await importVisits(db.open, [completed], NOW);
    expect(second.summary).toEqual({ added: 0, updated: 1, skipped: 0 });

    // Attempt to overwrite completed with a higher-revision open visit must be ignored!
    const downgrade = { ...completed, revision: 9, status: 'open' as const };
    const third = await importVisits(db.open, [downgrade], NOW);
    expect(third.summary).toEqual({ added: 0, updated: 0, skipped: 1 });

    const [stored] = await readAll<StoredVisit>(db.open, 'visits');
    expect(stored!.status).toBe('completed');
    expect(stored!.revision).toBe(4);
    expect(stored!.loops).toBe(2);
    expect(stored!.seeks).toBe(1);
    expect(stored!.switchBurst).toBe(6);
    expect(stored!.returnedSameTab).toBe(true);

    const [rollup] = await readAll<DayRollup>(db.open, 'rollups');
    expect(rollup).toMatchObject({ visits: 1, completed: 1, activeMs: 8_000 });
  });

  test('deleteVisits removes only the targeted sitting and accurately recomputes day rollups', async () => {
    const db = freshDatabase();
    const keep = visitFixture({ startedAt: NOW - 600_000, activeMs: 5_000, endedOffset: 5_000, spans: [{ from: 0, to: 5_000 }], status: 'completed' });
    const drop = visitFixture({ startedAt: NOW - 100_000, activeMs: 12_000, endedOffset: 12_000, spans: [{ from: 0, to: 12_000 }], status: 'completed' });
    await importVisits(db.open, [keep, drop], NOW);

    const removed = await deleteVisits(db.open, [drop.id]);
    expect(removed.deleted).toBe(1);

    const [rollup] = await readAll<DayRollup>(db.open, 'rollups');
    expect(rollup).toMatchObject({ visits: 1, completed: 1, activeMs: 5_000 });
    expect((await readStoreStats(db.open)).totalVisits).toBe(1);
  });
});
