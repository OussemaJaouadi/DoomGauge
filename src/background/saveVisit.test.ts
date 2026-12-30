import { describe, expect, test } from 'bun:test';

import { rebuildRollups } from './maintenance';
import { checkRevision, saveVisit, type SaveInput } from './saveVisit';
import { NOW, freshDatabase, readAll, storedFixture, visitFixture } from './testSupport';
import { localDateKey } from '../shared/time';
import type { DayRollup, StoredVisit, Visit } from '../shared/visit';

const OWNER = { tabId: 7, documentId: 'doc-7', now: NOW };

function input(visit: Visit, overrides: Partial<SaveInput> = {}): SaveInput {
  return { visit, ...OWNER, ...overrides };
}

function sortRollups(rows: DayRollup[]): DayRollup[] {
  return [...rows].sort((a, b) => `${a.date}|${a.platform}`.localeCompare(`${b.date}|${b.platform}`));
}

describe('checkRevision', () => {
  const previous = storedFixture({ revision: 2, spans: [{ from: 0, to: 5_000 }, { from: 6_000, to: 9_000 }], activeMs: 8_000, endedOffset: 10_000 });

  test('accepts a first revision and a strictly newer one that only grows', () => {
    expect(checkRevision(undefined, previous)).toBe('accept');
    const grown: StoredVisit = { ...previous, revision: 3, spans: [{ from: 0, to: 5_000 }, { from: 6_000, to: 12_000 }], activeMs: 11_000, endedOffset: 12_000 };
    expect(checkRevision(previous, grown)).toBe('accept');
  });

  test('treats equal or older revisions as duplicates', () => {
    expect(checkRevision(previous, { ...previous })).toBe('duplicate');
    expect(checkRevision(previous, { ...previous, revision: 1 })).toBe('duplicate');
  });

  test('rejects a different owner or start', () => {
    expect(checkRevision(previous, { ...previous, revision: 3, tabId: 8 })).toBe('ownership-mismatch');
    expect(checkRevision(previous, { ...previous, revision: 3, documentId: 'other' })).toBe('ownership-mismatch');
    expect(checkRevision(previous, { ...previous, revision: 3, startedAt: previous.startedAt + 1 })).toBe('ownership-mismatch');
  });

  test('a completed visit is final', () => {
    expect(checkRevision({ ...previous, status: 'completed' }, { ...previous, revision: 3 })).toBe('final-visit');
  });

  test('an interrupted visit can be revived by a newer revision', () => {
    expect(checkRevision({ ...previous, status: 'interrupted' }, { ...previous, revision: 3, status: 'open' })).toBe('accept');
  });

  test('rejects shrinking time or rewritten sealed spans', () => {
    expect(checkRevision(previous, { ...previous, revision: 3, endedOffset: 9_999 })).toBe('invalid-request');
    expect(checkRevision(previous, { ...previous, revision: 3, spans: [{ from: 0, to: 4_000 }, { from: 6_000, to: 10_000 }] })).toBe('invalid-request');
    expect(checkRevision(previous, { ...previous, revision: 3, spans: [{ from: 1, to: 5_000 }, { from: 6_000, to: 9_000 }] })).toBe('invalid-request');
    expect(checkRevision(previous, { ...previous, revision: 3, spans: [{ from: 0, to: 5_000 }, { from: 6_000, to: 8_000 }], activeMs: 8_000 })).toBe('invalid-request');
    expect(checkRevision(previous, { ...previous, revision: 3, spans: [{ from: 0, to: 5_000 }] })).toBe('invalid-request');
  });
});

describe('saveVisit', () => {
  test('stores a first revision and creates its rollup row', async () => {
    const database = freshDatabase();
    const visit = visitFixture();
    const outcome = await saveVisit(database.open, input(visit));
    expect(outcome).toEqual({ ok: true, stored: true, dates: [localDateKey(visit.startedAt)] });
    const visits = await readAll<StoredVisit>(database.open, 'visits');
    expect(visits).toHaveLength(1);
    expect(visits[0]).toMatchObject({ ...visit, tabId: 7, documentId: 'doc-7', receivedAt: NOW });
    const rollups = await readAll<DayRollup>(database.open, 'rollups');
    expect(rollups).toHaveLength(1);
    expect(rollups[0]).toMatchObject({ platform: 'youtube', visits: 1, completed: 0, activeMs: 8_000 });
  });

  test('a resent or older revision acknowledges without writing', async () => {
    const database = freshDatabase();
    const visit = visitFixture({ revision: 2 });
    await saveVisit(database.open, input(visit));
    expect(await saveVisit(database.open, input(visit, { now: NOW + 5_000 }))).toEqual({ ok: true, stored: false, dates: [] });
    expect(await saveVisit(database.open, input({ ...visit, revision: 1 }))).toEqual({ ok: true, stored: false, dates: [] });
    const [stored] = await readAll<StoredVisit>(database.open, 'visits');
    expect(stored!.receivedAt).toBe(NOW);
  });

  test('a newer revision replaces the old contribution instead of adding to it', async () => {
    const database = freshDatabase();
    const visit = visitFixture();
    await saveVisit(database.open, input(visit));
    const grown: Visit = { ...visit, revision: 2, spans: [{ from: 0, to: 5_000 }, { from: 6_000, to: 15_000 }], activeMs: 14_000, endedOffset: 15_000, status: 'completed' };
    await saveVisit(database.open, input(grown));
    const [rollup] = await readAll<DayRollup>(database.open, 'rollups');
    expect(rollup).toMatchObject({ visits: 1, completed: 1, quickSkips: 0, activeMs: 14_000 });
  });

  test('rejects ownership mismatches and writes to final visits', async () => {
    const database = freshDatabase();
    const visit = visitFixture();
    await saveVisit(database.open, input(visit));
    expect(await saveVisit(database.open, input({ ...visit, revision: 2 }, { tabId: 9 }))).toEqual({ ok: false, code: 'ownership-mismatch' });
    await saveVisit(database.open, input({ ...visit, revision: 2, status: 'completed' }));
    expect(await saveVisit(database.open, input({ ...visit, revision: 3 }))).toEqual({ ok: false, code: 'final-visit' });
    const visits = await readAll<StoredVisit>(database.open, 'visits');
    expect(visits).toHaveLength(1);
    expect(visits[0]!.revision).toBe(2);
  });

  test('rollups stay equal to a rebuild from raw visits across random revision sequences', async () => {
    const database = freshDatabase();
    let seed = 7;
    const random = () => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed / 2_147_483_648;
    };
    const platforms = ['youtube', 'instagram', 'facebook', 'tiktok'] as const;
    for (let visitIndex = 0; visitIndex < 40; visitIndex++) {
      const startedAt = NOW - Math.floor(random() * 30 * 3_600_000);
      const base = visitFixture({ platform: platforms[visitIndex % platforms.length], startedAt, spans: [], activeMs: 0, endedOffset: 0 });
      const spans: Visit['spans'] = [];
      let cursor = 0;
      let endedOffset = 0;
      let revision = 0;
      const revisions = 1 + Math.floor(random() * 6);
      for (let step = 0; step < revisions; step++) {
        revision += 1;
        const extend = random() < 0.7;
        if (extend) {
          const last = spans.at(-1);
          const gap = random() < 0.5;
          if (last && !gap) {
            last.to += 1 + Math.floor(random() * 20_000);
            cursor = last.to;
          } else {
            const from = cursor + Math.floor(random() * 5_000);
            const to = from + 1 + Math.floor(random() * 20_000);
            spans.push({ from, to });
            cursor = to;
          }
        }
        const final = step === revisions - 1 && random() < 0.6;
        endedOffset = Math.max(endedOffset, cursor + Math.floor(random() * 2_000));
        const visit: Visit = {
          ...base,
          revision,
          spans: spans.map((span) => ({ ...span })),
          activeMs: spans.reduce((sum, span) => sum + span.to - span.from, 0),
          endedOffset,
          status: final ? 'completed' : 'open',
        };
        const outcome = await saveVisit(database.open, input(visit, { now: NOW + step }));
        expect(outcome.ok).toBe(true);
      }
    }
    const incremental = sortRollups(await readAll<DayRollup>(database.open, 'rollups'));
    expect(incremental.length).toBeGreaterThan(0);
    await rebuildRollups(database.open, localDateKey(NOW - 40 * 3_600_000), localDateKey(NOW + 3_600_000));
    const rebuilt = sortRollups(await readAll<DayRollup>(database.open, 'rollups'));
    expect(incremental).toEqual(rebuilt);
  });
});
