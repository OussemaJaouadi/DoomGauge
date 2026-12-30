import { describe, expect, test } from 'bun:test';

import { MAX_SPANS } from './messages';
import { parseSaveRequest, parseVisit } from './parseVisit';
import type { Visit } from './visit';

const NOW = 1_760_000_000_000;

function validVisit(overrides: Partial<Visit> = {}): Visit {
  return {
    id: '3b241101-e2bb-4255-8caf-4136c566a962',
    platform: 'youtube',
    reelId: 'abc_DEF-123',
    startedAt: NOW - 10_000,
    endedOffset: 8_000,
    activeMs: 5_000,
    spans: [{ from: 0, to: 3_000 }, { from: 4_000, to: 6_000 }],
    videoMs: 15_000,
    revision: 3,
    status: 'open',
    ...overrides,
  };
}

describe('parseVisit', () => {
  test('accepts a valid visit and returns a new object with only known fields', () => {
    const raw = { ...validVisit(), extra: 'nope', spans: [{ from: 0, to: 3_000, note: 'x' }, { from: 4_000, to: 6_000 }] };
    const parsed = parseVisit(raw, NOW);
    expect(parsed).toEqual(validVisit());
    expect(parsed).not.toBe(raw);
    expect('extra' in (parsed as object)).toBe(false);
    expect('note' in (parsed!.spans[0] as object)).toBe(false);
  });

  test('omits optional fields that were absent', () => {
    const { reelId: _r, videoMs: _v, ...rest } = validVisit();
    const parsed = parseVisit(rest, NOW);
    expect(parsed).toBeDefined();
    expect('reelId' in parsed!).toBe(false);
    expect('videoMs' in parsed!).toBe(false);
  });

  test('rejects activeMs that differs from the span sum, even by one ms', () => {
    expect(parseVisit(validVisit({ activeMs: 5_001 }), NOW)).toBeUndefined();
    expect(parseVisit(validVisit({ activeMs: 4_999 }), NOW)).toBeUndefined();
  });

  test('rejects fractional offsets', () => {
    expect(parseVisit(validVisit({ spans: [{ from: 0, to: 2_500.5 }], activeMs: 2_500.5 }), NOW)).toBeUndefined();
    expect(parseVisit(validVisit({ endedOffset: 8_000.25 }), NOW)).toBeUndefined();
  });

  test('bounds startedAt to 36 hours in the past and 60 seconds in the future', () => {
    expect(parseVisit(validVisit({ startedAt: NOW - 36 * 3_600_000 - 1 }), NOW)).toBeUndefined();
    expect(parseVisit(validVisit({ startedAt: NOW - 36 * 3_600_000 }), NOW)).toBeDefined();
    expect(parseVisit(validVisit({ startedAt: NOW + 60_001, endedOffset: 0, activeMs: 0, spans: [] }), NOW)).toBeUndefined();
    expect(parseVisit(validVisit({ startedAt: NOW + 60_000, endedOffset: 0, activeMs: 0, spans: [] }), NOW)).toBeDefined();
    expect(parseVisit(validVisit({ startedAt: 0 }), NOW)).toBeUndefined();
  });

  test('rejects spans that overlap, reverse, or exceed endedOffset', () => {
    expect(parseVisit(validVisit({ spans: [{ from: 0, to: 3_000 }, { from: 2_000, to: 4_000 }], activeMs: 5_000 }), NOW)).toBeUndefined();
    expect(parseVisit(validVisit({ spans: [{ from: 3_000, to: 1_000 }], activeMs: -2_000 }), NOW)).toBeUndefined();
    expect(parseVisit(validVisit({ spans: [{ from: 0, to: 9_000 }], activeMs: 9_000 }), NOW)).toBeUndefined();
    expect(parseVisit(validVisit({ spans: [{ from: 1_000, to: 1_000 }], activeMs: 0 }), NOW)).toBeUndefined();
  });

  test('caps the number of spans', () => {
    const spans = Array.from({ length: MAX_SPANS + 1 }, (_, index) => ({ from: index * 2, to: index * 2 + 1 }));
    const visit = validVisit({ spans, activeMs: spans.length, endedOffset: spans.length * 2 });
    expect(parseVisit(visit, NOW)).toBeUndefined();
    const okSpans = spans.slice(0, MAX_SPANS);
    expect(parseVisit(validVisit({ spans: okSpans, activeMs: okSpans.length, endedOffset: okSpans.length * 2 }), NOW)).toBeDefined();
  });

  test('rejects bad ids, platforms, reel ids, statuses, revisions and durations', () => {
    expect(parseVisit(validVisit({ id: 'not-a-uuid' }), NOW)).toBeUndefined();
    expect(parseVisit(validVisit({ platform: 'tiktok' }), NOW)?.platform).toBe('tiktok');
    expect(parseVisit({ ...validVisit(), platform: 'snapchat' }, NOW)).toBeUndefined();
    expect(parseVisit(validVisit({ reelId: 'a'.repeat(65) }), NOW)).toBeUndefined();
    expect(parseVisit(validVisit({ reelId: 'has/slash' }), NOW)).toBeUndefined();
    expect(parseVisit({ ...validVisit(), status: 'done' }, NOW)).toBeUndefined();
    expect(parseVisit(validVisit({ revision: 0 }), NOW)).toBeUndefined();
    expect(parseVisit(validVisit({ videoMs: 0 }), NOW)).toBeUndefined();
    expect(parseVisit(validVisit({ videoMs: 86_400_001 }), NOW)).toBeUndefined();
  });

  test('rejects non-objects', () => {
    expect(parseVisit(null, NOW)).toBeUndefined();
    expect(parseVisit('visit', NOW)).toBeUndefined();
    expect(parseVisit([], NOW)).toBeUndefined();
  });
});

describe('parseSaveRequest', () => {
  test('defaults droppedSinceAck to zero, bounds it, and rejects null', () => {
    expect(parseSaveRequest({ type: 'visit:save', visit: validVisit() }, NOW)?.droppedSinceAck).toBe(0);
    expect(parseSaveRequest({ type: 'visit:save', visit: validVisit(), droppedSinceAck: 7 }, NOW)?.droppedSinceAck).toBe(7);
    expect(parseSaveRequest({ type: 'visit:save', visit: validVisit(), droppedSinceAck: null }, NOW)).toBeUndefined();
    expect(parseSaveRequest({ type: 'visit:save', visit: validVisit(), droppedSinceAck: -1 }, NOW)).toBeUndefined();
    expect(parseSaveRequest({ type: 'visit:save', visit: validVisit(), droppedSinceAck: 10_001 }, NOW)).toBeUndefined();
  });

  test('normalizes uppercase UUIDs and rejects visits ending far in the future', () => {
    const upper = validVisit({ id: '3B241101-E2BB-4255-8CAF-4136C566A962' });
    expect(parseVisit(upper, NOW)?.id).toBe('3b241101-e2bb-4255-8caf-4136c566a962');
    const futureEnd = validVisit({ startedAt: NOW, endedOffset: 120_000, activeMs: 120_000, spans: [{ from: 0, to: 120_000 }] });
    expect(parseVisit(futureEnd, NOW)).toBeUndefined();
  });

  test('rejects other types', () => {
    expect(parseSaveRequest({ type: 'focus:check' }, NOW)).toBeUndefined();
  });
});

describe('shape 2 fields', () => {
  test('accepts bounded values and rejects bad ones', () => {
    const ok = parseVisit(validVisit({ passes: 3, back: true, entry: 'feed', endCause: 'next', rate: 1.5, mutedMs: 1_000 }), NOW)!;
    expect(ok).toMatchObject({ passes: 3, back: true, entry: 'feed', endCause: 'next', rate: 1.5, mutedMs: 1_000 });
    expect(parseVisit({ ...validVisit(), passes: -1 }, NOW)).toBeUndefined();
    expect(parseVisit({ ...validVisit(), entry: 'home' }, NOW)).toBeUndefined();
    expect(parseVisit({ ...validVisit(), endCause: 'swipe' }, NOW)).toBeUndefined();
    expect(parseVisit({ ...validVisit(), rate: 40 }, NOW)).toBeUndefined();
    expect(parseVisit({ ...validVisit(), mutedMs: 5_001 }, NOW)).toBeUndefined();
    expect(parseVisit({ ...validVisit(), back: 'yes' }, NOW)).toBeUndefined();
  });
});
