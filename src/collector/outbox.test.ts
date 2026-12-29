import { describe, expect, test } from 'bun:test';

import { BACKOFF_MS, MAX_ATTEMPTS, Outbox } from './outbox';
import { failure, type Response, type SaveAck } from '../shared/messages';
import type { Visit } from '../shared/visit';

let sequence = 0;

function visit(overrides: Partial<Visit> = {}): Visit {
  sequence += 1;
  return {
    id: `00000000-0000-4000-8000-${String(sequence).padStart(12, '0')}`,
    platform: 'youtube',
    startedAt: 1_760_000_000_000 + sequence * 1000,
    endedOffset: 0,
    activeMs: 0,
    spans: [],
    revision: 1,
    status: 'open',
    ...overrides,
  };
}

function harness(reply: (visit: Visit, dropped: number) => Response | Promise<Response>) {
  let now = 1_000_000;
  const sent: { id: string; revision: number; dropped: number }[] = [];
  const acks: SaveAck[] = [];
  const outbox = new Outbox(
    async (candidate, dropped) => {
      sent.push({ id: candidate.id, revision: candidate.revision, dropped });
      return reply(candidate, dropped);
    },
    (ack) => acks.push(ack),
    () => now,
  );
  return { outbox, sent, acks, advance: (ms: number) => { now += ms; } };
}

const ok = (candidate: Visit): Response => ({ ok: true, focused: true, revision: candidate.revision });

describe('Outbox', () => {
  test('C2 regression: a permanently rejected visit is dropped and never blocks the next one', async () => {
    const a = visit();
    const b = visit();
    const c = visit();
    const { outbox, sent } = harness((candidate) => (candidate.id === a.id ? failure('invalid-request') : ok(candidate)));
    outbox.put(a);
    outbox.put(b);
    outbox.put(c);
    await outbox.flush();
    expect(sent.map((entry) => entry.id)).toEqual([a.id, b.id, c.id]);
    expect(outbox.size).toBe(0);
    expect(outbox.dropped).toBe(1);
  });

  test('a transient failure backs off per visit and the others still go through', async () => {
    const a = visit();
    const b = visit();
    let failA = true;
    const { outbox, sent, advance } = harness((candidate) => (candidate.id === a.id && failA ? failure('storage-failed') : ok(candidate)));
    outbox.put(a);
    outbox.put(b);
    await outbox.flush();
    expect(sent.map((entry) => entry.id)).toEqual([a.id, b.id]);
    expect(outbox.size).toBe(1);
    expect(outbox.hasReady()).toBe(false);
    advance(BACKOFF_MS[0] - 1);
    expect(outbox.hasReady()).toBe(false);
    advance(1);
    expect(outbox.hasReady()).toBe(true);
    await outbox.flush();
    expect(sent).toHaveLength(3);
    advance(BACKOFF_MS[1]);
    failA = false;
    await outbox.flush();
    expect(sent).toHaveLength(4);
    expect(outbox.size).toBe(0);
    expect(outbox.dropped).toBe(0);
  });

  test('gives up after the maximum attempts and reports the drop on the next send', async () => {
    const a = visit();
    const b = visit();
    const { outbox, sent, advance } = harness((candidate) => (candidate.id === a.id ? failure('timeout') : ok(candidate)));
    outbox.put(a);
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      await outbox.flush();
      advance(30_000);
    }
    expect(sent.filter((entry) => entry.id === a.id)).toHaveLength(MAX_ATTEMPTS);
    expect(outbox.size).toBe(0);
    expect(outbox.dropped).toBe(1);
    outbox.put(b);
    await outbox.flush();
    expect(sent.at(-1)).toEqual({ id: b.id, revision: 1, dropped: 1 });
    outbox.put(visit());
    await outbox.flush();
    expect(sent.at(-1)!.dropped).toBe(0);
  });

  test('a newer snapshot replaces the pending one and keeps the retry count', async () => {
    const a = visit();
    const { outbox, sent, advance } = harness(() => failure('storage-failed'));
    outbox.put(a);
    await outbox.flush();
    outbox.put({ ...a, revision: 2 });
    expect(outbox.hasReady()).toBe(false);
    advance(BACKOFF_MS[0]);
    await outbox.flush();
    expect(sent.map((entry) => entry.revision)).toEqual([1, 2]);
    advance(BACKOFF_MS[1] - 1);
    expect(outbox.hasReady()).toBe(false);
  });

  test('an acknowledged revision that was superseded mid-flight is resent in the same flush', async () => {
    const a = visit();
    let outbox!: Outbox;
    const { outbox: created, sent } = harness((candidate) => {
      if (candidate.revision === 1) {
        outbox.put({ ...candidate, revision: 2 });
      }
      return ok(candidate);
    });
    outbox = created;
    outbox.put(a);
    await outbox.flush();
    expect(sent.map((entry) => entry.revision)).toEqual([1, 2]);
    expect(outbox.size).toBe(0);
  });

  test('a thrown send counts as a transient failure', async () => {
    const a = visit();
    const { outbox } = harness(() => { throw new Error('Extension context invalidated.'); });
    outbox.put(a);
    await outbox.flush();
    expect(outbox.size).toBe(1);
    expect(outbox.dropped).toBe(0);
  });

  test('acknowledgements reach the listener with the focus flag', async () => {
    const a = visit();
    const { outbox, acks } = harness((candidate) => ({ ok: true, focused: false, revision: candidate.revision }));
    outbox.put(a);
    await outbox.flush();
    expect(acks).toEqual([{ ok: true, focused: false, revision: 1 }]);
  });

  test('concurrent flush calls do not double-send', async () => {
    const a = visit();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const { outbox, sent } = harness(async (candidate) => {
      await gate;
      return ok(candidate);
    });
    outbox.put(a);
    const pending = Promise.all([outbox.flush(), outbox.flush(), outbox.flush()]);
    release();
    await pending;
    expect(sent).toHaveLength(1);
  });

  test('sendUrgent during an in-flight flush preserves droppedSinceAck and invokes onAck', async () => {
    const bad = visit({ id: '00000000-0000-4000-8000-000000000011' });
    const slow = visit({ id: '00000000-0000-4000-8000-000000000013', revision: 1 });
    const final = visit({ id: '00000000-0000-4000-8000-000000000012', revision: 3 });
    let releaseSlow!: () => void;
    const slowGate = new Promise<void>((resolve) => { releaseSlow = resolve; });
    const { outbox, sent, acks } = harness(async (candidate) => {
      if (candidate.id === bad.id) return failure('invalid-request');
      if (candidate.id === slow.id) {
        await slowGate;
        return ok(candidate);
      }
      return ok(candidate);
    });
    outbox.put(bad);
    await outbox.flush();
    expect(outbox.dropped).toBe(1);

    // Start an in-flight flush so outbox.busy === true, then call sendUrgent concurrently.
    outbox.put(slow);
    const inflight = outbox.flush();
    expect(outbox.busy).toBe(true);
    await outbox.sendUrgent(final);
    releaseSlow();
    await inflight;

    expect(sent.find((entry) => entry.id === final.id)?.dropped).toBe(1);
    expect(acks.some((a) => a.revision === 3)).toBe(true);
    expect(outbox.size).toBe(0);
  });
});
