import { describe, expect, test } from 'bun:test';
import { createDatabase } from './database';
import { createMessageHandler, type HandlerDeps } from './handleMessage';
import { NOW, freshDatabase, readAll, visitFixture } from './testSupport';
import type { StoredVisit, Visit } from '../shared/visit';

const EXTENSION_ID = 'abcdefghijklmnopabcdefghijklmnop';
const EXTENSION_ORIGIN = `chrome-extension://${EXTENSION_ID}/`;

type Sender = chrome.runtime.MessageSender;

function collector(overrides: Partial<Sender> = {}): Sender {
  return {
    id: EXTENSION_ID,
    tab: { id: 7 } as chrome.tabs.Tab,
    frameId: 0,
    documentId: 'doc-7',
    url: 'https://www.youtube.com/shorts/abc',
    origin: 'https://www.youtube.com',
    ...overrides,
  } as Sender;
}

function page(overrides: Partial<Sender> = {}): Sender {
  return { id: EXTENSION_ID, url: `${EXTENSION_ORIGIN}popup.html`, ...overrides } as Sender;
}

function appTab(overrides: Partial<Sender> = {}): Sender {
  return {
    id: EXTENSION_ID,
    tab: { id: 12, url: `${EXTENSION_ORIGIN}app.html#/overview` } as chrome.tabs.Tab,
    frameId: 0,
    url: `${EXTENSION_ORIGIN}app.html#/overview`,
    origin: EXTENSION_ORIGIN.slice(0, -1),
    ...overrides,
  } as Sender;
}

function setup(overrides: Partial<HandlerDeps> = {}) {
  const database = freshDatabase();
  const changed: string[][] = [];
  let clock = NOW;
  const deps: HandlerDeps = {
    open: database.open,
    extensionId: EXTENSION_ID,
    extensionOrigin: EXTENSION_ORIGIN,
    isFocusedTab: async () => true,
    onChanged: (dates) => changed.push(dates),
    now: () => clock,
    ...overrides,
  };
  const handler = createMessageHandler(deps);
  return { handler, database, changed, advance: (ms: number) => { clock += ms; } };
}

function save(visit: Visit, droppedSinceAck?: number) {
  return droppedSinceAck === undefined
    ? { type: 'visit:save', visit }
    : { type: 'visit:save', visit, droppedSinceAck };
}

describe('sender checks', () => {
  const rejected: [string, Partial<Sender>][] = [
    ['another extension', { id: 'other' }],
    ['no tab', { tab: undefined }],
    ['child frame', { frameId: 1 }],
    ['empty documentId', { documentId: '' }],
    ['unsupported host', { url: 'https://m.youtube.com/shorts/abc', origin: 'https://m.youtube.com' }],
    ['origin mismatch', { origin: 'https://www.instagram.com' }],
    ['http', { url: 'http://www.youtube.com/shorts/abc', origin: 'http://www.youtube.com' }],
  ];

  for (const [label, override] of rejected) {
    test(`rejects a save from ${label} and stores nothing`, async () => {
      const { handler, database } = setup();
      const response = await handler.handle(save(visitFixture()), collector(override));
      expect(response).toMatchObject({ ok: false, code: 'invalid-request' });
      expect(await readAll(database.open, 'visits')).toEqual([]);
    });
  }

  test('accepts Firefox/Safari MV3 collectors that omit documentId and origin', async () => {
    const { handler, database } = setup();
    const response = await handler.handle(save(visitFixture()), collector({ documentId: undefined, origin: undefined }));
    expect(response).toMatchObject({ ok: true, focused: true });
    const [stored] = await readAll<StoredVisit>(database.open, 'visits');
    expect(stored?.documentId).toBe('tab:7:youtube');
  });

  test('rejects a visit claiming a platform other than the sender host', async () => {
    const { handler, database } = setup();
    const response = await handler.handle(save(visitFixture({ platform: 'instagram' })), collector());
    expect(response).toMatchObject({ ok: false, code: 'invalid-request' });
    expect(await readAll(database.open, 'visits')).toEqual([]);
  });

  test('rejects a query from a web tab and accepts popup or extension app tabs', async () => {
    const { handler } = setup();
    const query = { type: 'activity:query', fromDate: '2026-10-12', toDate: '2026-10-18' };
    expect(await handler.handle(query, collector())).toMatchObject({ ok: false, code: 'invalid-request' });
    expect(await handler.handle(query, { id: 'other', url: `${EXTENSION_ORIGIN}popup.html` } as Sender)).toMatchObject({ ok: false });
    expect(await handler.handle(query, appTab({ frameId: 1 }))).toMatchObject({ ok: false, code: 'invalid-request' });
    expect(await handler.handle(query, appTab({ tab: { id: 12, url: 'https://evil.example/' } as chrome.tabs.Tab }))).toMatchObject({ ok: false, code: 'invalid-request' });
    expect(await handler.handle(query, appTab({ origin: 'https://evil.example' }))).toMatchObject({ ok: false, code: 'invalid-request' });
    expect(await handler.handle(query, page())).toMatchObject({ ok: true, days: [], savingIssues: 0, readAt: NOW });
    expect(await handler.handle(query, appTab())).toMatchObject({ ok: true, days: [], savingIssues: 0, readAt: NOW });
    expect(await handler.handle(query, appTab({ tab: { id: 12 } as chrome.tabs.Tab }))).toMatchObject({ ok: true, days: [], savingIssues: 0, readAt: NOW });
    expect(await handler.handle({ type: 'visits:query' }, appTab())).toMatchObject({ ok: true, visits: [] });
    expect(await handler.handle({ type: 'uptime:query', fromDate: '2026-10-12', toDate: '2026-10-18' }, appTab())).toMatchObject({ ok: true, windows: [] });
  });

  test('ignores unknown messages', () => {
    const { handler } = setup();
    expect(handler.handle({ type: 'theme:get' }, page())).toBeUndefined();
    expect(handler.handle('hello', page())).toBeUndefined();
    expect(handler.handle(null, page())).toBeUndefined();
  });
});

describe('visit:save', () => {
  test('stores a valid visit, reports focus and notifies changed dates', async () => {
    const { handler, database, changed } = setup();
    const visit = visitFixture({ revision: 4 });
    const response = await handler.handle(save(visit), collector());
    expect(response).toEqual({ ok: true, focused: true, revision: 4 });
    const [stored] = await readAll<StoredVisit>(database.open, 'visits');
    expect(stored).toMatchObject({ id: visit.id, tabId: 7, documentId: 'doc-7' });
    expect(changed).toEqual([['2026-10-18']]);
  });

  test('a duplicate revision acknowledges without a change notice', async () => {
    const { handler, changed } = setup();
    const visit = visitFixture();
    await handler.handle(save(visit), collector());
    await handler.handle(save(visit), collector());
    expect(changed).toHaveLength(1);
  });

  test('a focus check failure means not focused, not an error', async () => {
    const { handler } = setup({ isFocusedTab: async () => { throw new Error('no windows'); } });
    expect(await handler.handle(save(visitFixture()), collector())).toMatchObject({ ok: true, focused: false });
  });

  test('rate limits a tab after its burst and refills one token per second', async () => {
    const { handler, advance } = setup();
    const visit = visitFixture();
    for (let revision = 1; revision <= 20; revision++) {
      expect(await handler.handle(save({ ...visit, revision }), collector())).toMatchObject({ ok: true });
    }
    expect(await handler.handle(save({ ...visit, revision: 21 }), collector())).toEqual({ ok: false, code: 'rate-limited' });
    expect(await handler.handle(save(visitFixture()), collector({ tab: { id: 8 } as chrome.tabs.Tab, documentId: 'doc-8' }))).toMatchObject({ ok: true });
    advance(1_000);
    expect(await handler.handle(save({ ...visit, revision: 21 }), collector())).toMatchObject({ ok: true });
    expect(await handler.handle(save({ ...visit, revision: 22 }), collector())).toEqual({ ok: false, code: 'rate-limited' });
  });

  test('accumulates dropped snapshots into saving issues only on stored saves', async () => {
    const { handler } = setup();
    const first = visitFixture();
    await handler.handle(save(first, 3), collector());
    // Duplicate revision must not double-count droppedSinceAck.
    await handler.handle(save(first, 3), collector());
    // Ownership-mismatch rejection must not increment savingIssues.
    await handler.handle(save({ ...first, revision: 2 }, 9), collector({ tab: { id: 9 } as chrome.tabs.Tab, documentId: 'doc-9' }));
    await handler.handle(save(visitFixture(), 2), collector());
    expect(handler.savingIssues).toBe(5);
    const query = await handler.handle({ type: 'activity:query', fromDate: '2026-10-18', toDate: '2026-10-18' }, page());
    expect(query).toMatchObject({ ok: true, savingIssues: 5 });
  });

  test('rate limits focus:check and tolerates backward clock jumps', async () => {
    const { handler, advance } = setup();
    for (let i = 0; i < 20; i++) {
      expect(await handler.handle({ type: 'focus:check' }, collector())).toEqual({ ok: true, focused: true });
    }
    expect(await handler.handle({ type: 'focus:check' }, collector())).toEqual({ ok: false, code: 'rate-limited' });
    // Backward clock jump must not drive tokens deeply negative.
    advance(-60_000);
    expect(await handler.handle({ type: 'focus:check' }, collector())).toEqual({ ok: false, code: 'rate-limited' });
    advance(1_000);
    expect(await handler.handle({ type: 'focus:check' }, collector())).toEqual({ ok: true, focused: true });
  });

  test('reports storage failures with a transient code', async () => {
    const broken = createDatabase({ open: () => { throw new Error('nope'); } } as unknown as IDBFactory);
    const { handler } = setup({ open: broken.open });
    expect(await handler.handle(save(visitFixture()), collector())).toMatchObject({ ok: false, code: 'storage-failed' });
  });

  test('passes storage rejections through as permanent codes', async () => {
    const { handler } = setup();
    const visit = visitFixture();
    await handler.handle(save(visit), collector());
    const hijack = collector({ tab: { id: 9 } as chrome.tabs.Tab, documentId: 'doc-9' });
    expect(await handler.handle(save({ ...visit, revision: 2 }), hijack)).toEqual({ ok: false, code: 'ownership-mismatch' });
  });
});

describe('activity:query', () => {
  test('returns stored rows and rejects oversized ranges', async () => {
    const { handler } = setup();
    await handler.handle(save(visitFixture()), collector());
    const query = await handler.handle({ type: 'activity:query', fromDate: '2026-10-18', toDate: '2026-10-18' }, page());
    expect(query).toMatchObject({ ok: true });
    expect((query as { days: unknown[] }).days).toHaveLength(1);
    const tooWide = await handler.handle({ type: 'activity:query', fromDate: '2025-01-01', toDate: '2026-10-18' }, page());
    expect(tooWide).toMatchObject({ ok: false, code: 'invalid-request' });
  });
});

describe('visits:query', () => {
  test('returns stored visits to extension pages only and rejects a malformed cursor', async () => {
    const { handler } = setup();
    await handler.handle(save(visitFixture()), collector());
    expect(await handler.handle({ type: 'visits:query' }, collector())).toMatchObject({ ok: false, code: 'invalid-request' });
    expect(await handler.handle({ type: 'visits:query', after: { startedAt: -1, id: 'x' } }, page())).toMatchObject({ ok: false, code: 'invalid-request' });
    const result = await handler.handle({ type: 'visits:query' }, page());
    expect(result).toMatchObject({ ok: true });
    const visits = (result as { visits: Visit[] }).visits;
    expect(visits).toHaveLength(1);
    expect('tabId' in visits[0]!).toBe(false);
    expect('documentId' in visits[0]!).toBe(false);
    expect('receivedAt' in visits[0]!).toBe(false);
    const after = { startedAt: visits[0]!.startedAt, id: visits[0]!.id };
    expect(await handler.handle({ type: 'visits:query', after }, page())).toEqual({ ok: true, visits: [], savingIssues: 0 });
  });

  test('a date range keeps visits that started inside it and rejects an oversized one', async () => {
    const { handler } = setup();
    await handler.handle(save(visitFixture()), collector());
    const inside = await handler.handle({ type: 'visits:query', fromDate: '2026-10-18', toDate: '2026-10-18' }, page());
    expect((inside as { visits: Visit[] }).visits).toHaveLength(1);
    const outside = await handler.handle({ type: 'visits:query', fromDate: '2026-10-19', toDate: '2026-10-20' }, page());
    expect(outside).toEqual({ ok: true, visits: [], savingIssues: 0 });
    const tooWide = await handler.handle({ type: 'visits:query', fromDate: '2025-01-01', toDate: '2026-10-18' }, page());
    expect(tooWide).toMatchObject({ ok: false, code: 'invalid-request' });
  });
});

describe('mirror:get, mirror:set, markers, import & delete', () => {
  test('extension pages can update mirror config and collectors can read it (but never write it)', async () => {
    const { handler } = setup();
    const initial = await handler.handle({ type: 'mirror:get' }, collector());
    expect(initial).toEqual({
      ok: true,
      config: {
        mode: 'off',
        airlockMinutes: 0,
        airlockAtWindDown: false,
        windDownMinutes: 1380,
        sessionGapMs: 180_000,
        exitMode: 'previous-tab',
        toolbarCue: false,
        platforms: { youtube: true, instagram: true, facebook: true, tiktok: true },
      },
    });

    const next = {
      mode: 'doorway' as const,
      airlockMinutes: 15 as const,
      airlockAtWindDown: true,
      windDownMinutes: 1560 as const,
      sessionGapMs: 300_000 as const,
      exitMode: 'close-tab' as const,
      toolbarCue: true,
      platforms: { youtube: true, instagram: true, facebook: true, tiktok: false },
    };
    expect(await handler.handle({ type: 'mirror:set', config: next }, collector())).toMatchObject({ ok: false, code: 'invalid-request' });
    expect(await handler.handle({ type: 'mirror:set', config: next }, appTab())).toEqual({ ok: true, config: next });
    expect(await handler.handle({ type: 'mirror:get' }, collector())).toEqual({ ok: true, config: next });

    // Disabled platform gets tracked: false on focus:check and is never stored on visit:save.
    const tiktokSender = collector({ url: 'https://www.tiktok.com/foryou', origin: 'https://www.tiktok.com' });
    expect(await handler.handle({ type: 'focus:check' }, tiktokSender)).toEqual({ ok: true, focused: false, tracked: false });
    const ttVisit = visitFixture({ platform: 'tiktok' });
    expect(await handler.handle(save(ttVisit), tiktokSender)).toEqual({ ok: true, focused: false, revision: ttVisit.revision, tracked: false });
    const stored = await handler.handle({ type: 'visits:query' }, appTab());
    expect((stored as { visits: Visit[] }).visits).toHaveLength(0);
  });

  test('day markers, JSON import merge, delete, and store stats work end-to-end', async () => {
    const { handler } = setup();
    expect(await handler.handle({ type: 'markers:set', date: '2026-10-18', marker: 'headache' }, appTab())).toEqual({
      ok: true,
      markers: { '2026-10-18': 'headache' },
    });
    expect(await handler.handle({ type: 'markers:set', date: '2026-10-18', marker: null }, appTab())).toEqual({
      ok: true,
      markers: {},
    });

    const oldVisit = visitFixture({ startedAt: Date.UTC(2025, 4, 10, 12, 0, 0), status: 'completed' });
    const imp = await handler.handle({ type: 'visits:import', visits: [oldVisit, { bad: true }] }, appTab());
    expect(imp).toEqual({ ok: true, summary: { added: 1, updated: 0, skipped: 1 } });
    const dup = await handler.handle({ type: 'visits:import', visits: [oldVisit] }, appTab());
    expect(dup).toEqual({ ok: true, summary: { added: 0, updated: 0, skipped: 1 } });

    const stats = await handler.handle({ type: 'store:stats' }, appTab());
    expect(stats).toMatchObject({ ok: true, stats: { totalVisits: 1, recordedDays: 1 } });

    const del = await handler.handle({ type: 'visits:delete', ids: [oldVisit.id] }, appTab());
    expect(del).toEqual({ ok: true, deleted: 1 });
    expect(await handler.handle({ type: 'store:stats' }, appTab())).toMatchObject({ ok: true, stats: { totalVisits: 0, recordedDays: 0 } });
  });
});
