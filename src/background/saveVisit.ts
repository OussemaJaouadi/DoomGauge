// Saves one visit revision and keeps the rollups in step, all inside a single transaction.

import { requestResult, runTransaction, type OpenDatabase } from './database';
import { applyDelta, contributions, rollupKey, type RollupDelta } from './rollup';
import { emptyRollup, type DayRollup, type StoredVisit, type Visit } from '../shared/visit';

export type SaveRejection = 'ownership-mismatch' | 'final-visit' | 'invalid-request';

export type SaveOutcome =
  | { ok: true; stored: boolean; dates: string[] }
  | { ok: false; code: SaveRejection };

export interface SaveInput {
  visit: Visit;
  tabId: number;
  documentId: string;
  now: number;
}

/** Decides what an incoming revision may do to what is already stored. */
export function checkRevision(previous: StoredVisit | undefined, next: StoredVisit): SaveRejection | 'duplicate' | 'accept' {
  if (!previous) {
    return 'accept';
  }
  const sameOwner = previous.tabId === next.tabId
    && previous.documentId === next.documentId
    && previous.platform === next.platform
    && previous.startedAt === next.startedAt;
  if (!sameOwner) {
    return 'ownership-mismatch';
  }
  if (next.revision <= previous.revision) {
    return 'duplicate';
  }
  if (previous.status === 'completed') {
    return 'final-visit';
  }
  const shrank = next.endedOffset < previous.endedOffset || next.activeMs < previous.activeMs;
  if (shrank) {
    return 'invalid-request';
  }
  for (let index = 0; index < previous.spans.length; index++) {
    const sealed = previous.spans[index]!;
    const current = next.spans[index];
    if (!current || current.from !== sealed.from) {
      return 'invalid-request';
    }
    const isLast = index === previous.spans.length - 1;
    const rewritten = isLast ? current.to < sealed.to : current.to !== sealed.to;
    if (rewritten) {
      return 'invalid-request';
    }
  }
  return 'accept';
}

/** Writes `next` over `previous` and moves rollups from the old contribution to the new one. */
export async function writeVisitChange(
  transaction: IDBTransaction,
  previous: StoredVisit | undefined,
  next: StoredVisit,
): Promise<string[]> {
  transaction.objectStore('visits').put(next);
  const rollups = transaction.objectStore('rollups');
  const byKey = new Map<string, { date: string; remove?: RollupDelta; add?: RollupDelta }>();
  const keyOf = (delta: RollupDelta) => `${delta.date}|${delta.platform}`;
  if (previous) {
    for (const delta of contributions(previous)) {
      byKey.set(keyOf(delta), { date: delta.date, remove: delta });
    }
  }
  for (const delta of contributions(next)) {
    const entry = byKey.get(keyOf(delta)) ?? { date: delta.date };
    entry.add = delta;
    byKey.set(keyOf(delta), entry);
  }
  const dates: string[] = [];
  for (const entry of byKey.values()) {
    const key = rollupKey(entry.date, next.platform);
    const existing = await requestResult(rollups.get(key) as IDBRequest<DayRollup | undefined>);
    let rollup = existing ?? emptyRollup(entry.date, next.platform);
    if (entry.remove) {
      rollup = applyDelta(rollup, entry.remove, -1);
    }
    if (entry.add) {
      rollup = applyDelta(rollup, entry.add, 1);
    }
    rollups.put(rollup);
    dates.push(entry.date);
  }
  return dates;
}

export function saveVisit(open: OpenDatabase, input: SaveInput): Promise<SaveOutcome> {
  const next: StoredVisit = {
    ...input.visit,
    tabId: input.tabId,
    documentId: input.documentId,
    receivedAt: input.now,
  };
  const durability: IDBTransactionDurability = input.visit.status === 'open' ? 'relaxed' : 'strict';
  return runTransaction(open, ['visits', 'rollups'], 'readwrite', async (transaction) => {
    const visits = transaction.objectStore('visits');
    const previous = await requestResult(visits.get(next.id) as IDBRequest<StoredVisit | undefined>);
    const decision = checkRevision(previous, next);
    if (decision === 'duplicate') {
      return { ok: true, stored: false, dates: [] };
    }
    if (decision !== 'accept') {
      return { ok: false, code: decision };
    }
    const dates = await writeVisitChange(transaction, previous, next);
    return { ok: true, stored: true, dates };
  }, durability);
}
