import { describe, expect, test } from 'bun:test';

import { isPermanent } from './messages';
import { isDayRollup, parseQueryRequest, parseVisitsQueryRequest } from './parseRequest';

describe('parseQueryRequest', () => {
  test('accepts ordered date keys', () => {
    expect(parseQueryRequest({ type: 'activity:query', fromDate: '2026-10-01', toDate: '2026-10-18' }))
      .toEqual({ type: 'activity:query', fromDate: '2026-10-01', toDate: '2026-10-18' });
  });

  test('rejects reversed, malformed or impossible dates', () => {
    expect(parseQueryRequest({ type: 'activity:query', fromDate: '2026-10-18', toDate: '2026-10-01' })).toBeUndefined();
    expect(parseQueryRequest({ type: 'activity:query', fromDate: '2026-1-1', toDate: '2026-10-01' })).toBeUndefined();
    expect(parseQueryRequest({ type: 'activity:query', fromDate: '2026-02-30', toDate: '2026-10-01' })).toBeUndefined();
  });
});

describe('isDayRollup', () => {
  test('accepts a well-formed row and rejects a malformed one', () => {
    const row = { date: '2026-10-18', platform: 'instagram', visits: 3, completed: 3, quickSkips: 1, activeMs: 40_000, hourMs: new Array(24).fill(0) };
    expect(isDayRollup(row)).toBe(true);
    expect(isDayRollup({ ...row, hourMs: new Array(23).fill(0) })).toBe(false);
    expect(isDayRollup({ ...row, visits: -1 })).toBe(false);
    expect(isDayRollup({ ...row, platform: 'x' })).toBe(false);
  });
});

test('permanent failures are exactly the three rejection codes', () => {
  expect(isPermanent('invalid-request')).toBe(true);
  expect(isPermanent('ownership-mismatch')).toBe(true);
  expect(isPermanent('final-visit')).toBe(true);
  expect(isPermanent('rate-limited')).toBe(false);
  expect(isPermanent('storage-failed')).toBe(false);
  expect(isPermanent('timeout')).toBe(false);
  expect(isPermanent('background-unavailable')).toBe(false);
});

describe('parseVisitsQueryRequest', () => {
  test('accepts a first page and a well-formed cursor, copying only known fields', () => {
    expect(parseVisitsQueryRequest({ type: 'visits:query' })).toEqual({ type: 'visits:query' });
    const after = { startedAt: 1_760_000_000_000, id: '3b241101-e2bb-4255-8caf-4136c566a962', extra: 1 };
    expect(parseVisitsQueryRequest({ type: 'visits:query', after }))
      .toEqual({ type: 'visits:query', after: { startedAt: after.startedAt, id: after.id } });
  });

  test('accepts a date range and rejects a half or reversed one', () => {
    expect(parseVisitsQueryRequest({ type: 'visits:query', fromDate: '2026-10-01', toDate: '2026-10-18' }))
      .toEqual({ type: 'visits:query', fromDate: '2026-10-01', toDate: '2026-10-18' });
    expect(parseVisitsQueryRequest({ type: 'visits:query', fromDate: '2026-10-01' })).toBeUndefined();
    expect(parseVisitsQueryRequest({ type: 'visits:query', fromDate: '2026-10-18', toDate: '2026-10-01' })).toBeUndefined();
  });

  test('rejects malformed cursors and other types', () => {
    expect(parseVisitsQueryRequest({ type: 'visits:query', after: null })).toBeUndefined();
    expect(parseVisitsQueryRequest({ type: 'visits:query', after: { startedAt: 1.5, id: '3b241101-e2bb-4255-8caf-4136c566a962' } })).toBeUndefined();
    expect(parseVisitsQueryRequest({ type: 'visits:query', after: { startedAt: 1, id: 'nope' } })).toBeUndefined();
    expect(parseVisitsQueryRequest({ type: 'activity:query' })).toBeUndefined();
  });
});
