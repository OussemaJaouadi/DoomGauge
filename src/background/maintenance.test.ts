import { describe, expect, test } from 'bun:test';

import { FRESH_CHECKPOINT_MS, STALE_OPEN_MS, recoverTab, sweepStaleOpenVisits } from './maintenance';
import { saveVisit } from './saveVisit';
import { NOW, countingOpen, freshDatabase, putAll, readAll, storedFixture, visitFixture } from './testSupport';
import type { DayRollup, StoredVisit } from '../shared/visit';

describe('recoverTab', () => {
  test('completes visits with a fresh checkpoint, interrupts older ones, leaves other tabs alone', async () => {
    const database = freshDatabase();
    const fresh = storedFixture({ tabId: 7, receivedAt: NOW - FRESH_CHECKPOINT_MS });
    const stale = storedFixture({ tabId: 7, receivedAt: NOW - FRESH_CHECKPOINT_MS - 1 });
    const otherTab = storedFixture({ tabId: 8, receivedAt: NOW });
    const done = storedFixture({ tabId: 7, receivedAt: NOW, status: 'completed' });
    await putAll(database.open, 'visits', [fresh, stale, otherTab, done]);
    const dates = await recoverTab(database.open, 7, NOW);
    expect(dates).toEqual(['2026-10-18']);
    const byId = new Map((await readAll<StoredVisit>(database.open, 'visits')).map((visit) => [visit.id, visit]));
    expect(byId.get(fresh.id)!.status).toBe('completed');
    expect(byId.get(stale.id)!.status).toBe('interrupted');
    expect(byId.get(otherTab.id)!.status).toBe('open');
    expect(byId.get(done.id)!.status).toBe('completed');
  });

  test('moves the completed count in the rollup', async () => {
    const database = freshDatabase();
    const visit = visitFixture({ spans: [{ from: 0, to: 1_000 }], activeMs: 1_000, endedOffset: 1_000 });
    await saveVisit(database.open, { visit, tabId: 7, documentId: 'doc', now: NOW });
    await recoverTab(database.open, 7, NOW + 1_000);
    const [rollup] = await readAll<DayRollup>(database.open, 'rollups');
    expect(rollup).toMatchObject({ visits: 1, completed: 1, quickSkips: 1, activeMs: 1_000 });
  });

  test('opens no write transaction when the tab owns nothing open', async () => {
    const database = freshDatabase();
    await putAll(database.open, 'visits', [storedFixture({ tabId: 8 })]);
    const counted = countingOpen(database.open);
    expect(await recoverTab(counted.open, 7, NOW)).toEqual([]);
    expect(counted.writes()).toBe(0);
  });
});

describe('sweepStaleOpenVisits', () => {
  test('interrupts only visits idle for longer than the stale window', async () => {
    const database = freshDatabase();
    const recent = storedFixture({ receivedAt: NOW - STALE_OPEN_MS });
    const stale = storedFixture({ receivedAt: NOW - STALE_OPEN_MS - 1 });
    await putAll(database.open, 'visits', [recent, stale]);
    const counted = countingOpen(database.open);
    await sweepStaleOpenVisits(counted.open, NOW);
    expect(counted.writes()).toBe(1);
    const byId = new Map((await readAll<StoredVisit>(database.open, 'visits')).map((visit) => [visit.id, visit]));
    expect(byId.get(recent.id)!.status).toBe('open');
    expect(byId.get(stale.id)!.status).toBe('interrupted');
    const idle = countingOpen(database.open);
    await sweepStaleOpenVisits(idle.open, NOW);
    expect(idle.writes()).toBe(0);
  });

  test('a revived visit accepts the next collector revision', async () => {
    const database = freshDatabase();
    const visit = visitFixture();
    await saveVisit(database.open, { visit, tabId: 7, documentId: 'doc', now: NOW - STALE_OPEN_MS - 5_000 });
    await sweepStaleOpenVisits(database.open, NOW);
    const outcome = await saveVisit(database.open, { visit: { ...visit, revision: 2 }, tabId: 7, documentId: 'doc', now: NOW });
    expect(outcome.ok).toBe(true);
    const [stored] = await readAll<StoredVisit>(database.open, 'visits');
    expect(stored!.status).toBe('open');
  });
});
