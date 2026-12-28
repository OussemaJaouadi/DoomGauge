import { expect, test } from 'bun:test';

import { collectVisits } from './activitySource.live';
import { VISITS_PAGE_SIZE, type VisitCursor } from '../shared/messages';
import type { Visit } from '../shared/visit';

function visit(index: number): Visit {
  const id = `00000000-0000-4000-8000-${index.toString(16).padStart(12, '0')}`;
  return { id, platform: 'youtube', startedAt: 1_760_000_000_000 + index, endedOffset: 1, activeMs: 1, spans: [{ from: 0, to: 1 }], revision: 1, status: 'completed' };
}

test('walks pages until a short one, passing the last row as the cursor', async () => {
  const total = VISITS_PAGE_SIZE * 2 + 5;
  const all = Array.from({ length: total }, (_, index) => visit(index));
  const cursors: (VisitCursor | undefined)[] = [];
  const collected = await collectVisits(async (after) => {
    cursors.push(after);
    const start = after ? all.findIndex((row) => row.id === after.id) + 1 : 0;
    return all.slice(start, start + VISITS_PAGE_SIZE);
  });
  expect(collected).toHaveLength(total);
  expect(cursors).toEqual([
    undefined,
    { startedAt: all[VISITS_PAGE_SIZE - 1]!.startedAt, id: all[VISITS_PAGE_SIZE - 1]!.id },
    { startedAt: all[2 * VISITS_PAGE_SIZE - 1]!.startedAt, id: all[2 * VISITS_PAGE_SIZE - 1]!.id },
  ]);
});

test('an exact multiple of the page size ends with one empty page, and no visits is one empty page', async () => {
  const all = Array.from({ length: VISITS_PAGE_SIZE }, (_, index) => visit(index));
  let calls = 0;
  const collected = await collectVisits(async (after) => {
    calls += 1;
    return after ? [] : all;
  });
  expect(collected).toHaveLength(VISITS_PAGE_SIZE);
  expect(calls).toBe(2);
  expect(await collectVisits(async () => [])).toEqual([]);
});

test('a failed page fails the whole read', async () => {
  let calls = 0;
  const failing = collectVisits(async () => {
    calls += 1;
    if (calls === 2) {
      throw new Error('worker gone');
    }
    return Array.from({ length: VISITS_PAGE_SIZE }, (_, index) => visit(index));
  });
  await expect(failing).rejects.toThrow('worker gone');
});
