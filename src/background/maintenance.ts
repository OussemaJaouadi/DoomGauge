// Housekeeping that runs on tab close, worker boot and alarms. Every function reads first
// and opens a write transaction only when there is something to change. Nothing is ever
// deleted: raw visits are the analysis source and are kept for good.

import { requestResult, runTransaction, type OpenDatabase } from './database';
import { applyDelta, contributions } from './rollup';
import { writeVisitChange } from './saveVisit';
import { MAX_VISIT_AGE_MS } from '../shared/messages';
import { addDays, localMidnight } from '../shared/time';
import { emptyRollup, type DayRollup, type StoredVisit, type VisitStatus } from '../shared/visit';

/** A tab closed this soon after its last checkpoint ended its visit normally. */
export const FRESH_CHECKPOINT_MS = 5000;
/** An open visit with no checkpoint for this long has lost its collector. */
export const STALE_OPEN_MS = 60_000;

const OPEN_BATCH_LIMIT = 500;

/** Walks open visits via cursor without materialising the whole store, returning matching transitions. */
function collectOpenTransitions(
  open: OpenDatabase,
  decide: (visit: StoredVisit) => VisitStatus | undefined,
): Promise<Map<string, VisitStatus>> {
  return runTransaction(open, ['visits'], 'readonly', (transaction) => new Promise((resolve, reject) => {
    const index = transaction.objectStore('visits').index('by_status');
    const request = index.openCursor('open');
    const changes = new Map<string, VisitStatus>();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) {
        resolve(changes);
        return;
      }
      const next = decide(cursor.value as StoredVisit);
      if (next !== undefined) {
        changes.set((cursor.value as StoredVisit).id, next);
      }
      if (changes.size >= OPEN_BATCH_LIMIT) {
        resolve(changes);
        return;
      }
      cursor.continue();
    };
  }));
}

/** Applies status changes to visits that are still open, returning the dates whose rollups moved. */
async function transitionVisits(open: OpenDatabase, changes: Map<string, VisitStatus>): Promise<string[]> {
  if (changes.size === 0) {
    return [];
  }
  return runTransaction(open, ['visits', 'rollups'], 'readwrite', async (transaction) => {
    const visits = transaction.objectStore('visits');
    const dates = new Set<string>();
    for (const [id, status] of changes) {
      const current = await requestResult(visits.get(id) as IDBRequest<StoredVisit | undefined>);
      if (!current || current.status !== 'open') {
        continue;
      }
      const next: StoredVisit = { ...current, status };
      for (const date of await writeVisitChange(transaction, current, next)) {
        dates.add(date);
      }
    }
    return [...dates];
  });
}

async function drainOpenTransitions(open: OpenDatabase, decide: (visit: StoredVisit) => VisitStatus | undefined): Promise<string[]> {
  const dates = new Set<string>();
  for (;;) {
    const batch = await collectOpenTransitions(open, decide);
    if (batch.size === 0) {
      return [...dates];
    }
    for (const date of await transitionVisits(open, batch)) {
      dates.add(date);
    }
    if (batch.size < OPEN_BATCH_LIMIT) {
      return [...dates];
    }
  }
}

/** The tab is gone: a recent checkpoint means the visit ended, an old one means it was cut off. */
export function recoverTab(open: OpenDatabase, tabId: number, now: number): Promise<string[]> {
  return drainOpenTransitions(open, (visit) => {
    if (visit.tabId !== tabId) {
      return undefined;
    }
    return now - visit.receivedAt <= FRESH_CHECKPOINT_MS ? 'completed' : 'interrupted';
  });
}

/** Open visits nobody has checkpointed for a minute are marked interrupted; a live collector can still revive them. */
export function sweepStaleOpenVisits(open: OpenDatabase, now: number): Promise<string[]> {
  return drainOpenTransitions(open, (visit) => (now - visit.receivedAt > STALE_OPEN_MS ? 'interrupted' : undefined));
}

/** Recomputes rollups for a date range from raw visits. Repair tool and test oracle, not a hot path. */
export function rebuildRollups(open: OpenDatabase, fromDate: string, toDate: string): Promise<void> {
  return runTransaction(open, ['visits', 'rollups'], 'readwrite', async (transaction) => {
    const rollups = transaction.objectStore('rollups');
    const keys = await requestResult(rollups.getAllKeys(IDBKeyRange.bound([fromDate, ''], [toDate, '￿'])));
    for (const key of keys) {
      rollups.delete(key);
    }
    const earliestStart = localMidnight(fromDate).getTime() - MAX_VISIT_AGE_MS;
    const latestStart = localMidnight(addDays(toDate, 1)).getTime();
    const index = transaction.objectStore('visits').index('by_startedAt');
    const range = IDBKeyRange.bound(earliestStart, latestStart, false, true);
    const rebuilt = new Map<string, DayRollup>();
    await new Promise<void>((resolve, reject) => {
      const req = index.openCursor(range);
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) { resolve(); return; }
        for (const delta of contributions(cursor.value as StoredVisit)) {
          if (delta.date < fromDate || delta.date > toDate) continue;
          const mapKey = `${delta.date}|${delta.platform}`;
          const current = rebuilt.get(mapKey) ?? emptyRollup(delta.date, delta.platform);
          rebuilt.set(mapKey, applyDelta(current, delta, 1));
        }
        cursor.continue();
      };
      req.onerror = () => reject(req.error ?? new Error('Cursor scan failed.'));
    });
    for (const rollup of rebuilt.values()) {
      rollups.put(rollup);
    }
  });
}
