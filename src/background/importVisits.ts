// Local data ownership helpers: idempotent JSON import/merge, single-sitting delete,
// and accurate store statistics across the entire IndexedDB database.

import { requestResult, runTransaction, type OpenDatabase } from './database';
import { rebuildRollups } from './maintenance';
import { readLastExportedAt } from './mirrorConfig';
import { MAX_IMPORT_VISITS, type ImportSummary, type StoreStats } from '../shared/messages';
import { parseArchivedVisit } from '../shared/parseVisit';
import { localDateKey } from '../shared/time';
import type { StoredVisit, Visit } from '../shared/visit';

const IMPORT_CHUNK = 500;

function visitDateBounds(visit: Visit): [string, string] {
  const first = localDateKey(visit.startedAt);
  const last = localDateKey(visit.startedAt + visit.endedOffset);
  return first <= last ? [first, last] : [last, first];
}

function shouldReplace(existing: StoredVisit, incoming: Visit): boolean {
  if (existing.status === 'completed' && incoming.status !== 'completed') {
    return false;
  }
  if (incoming.status === 'completed' && existing.status !== 'completed') {
    return true;
  }
  return incoming.revision > existing.revision;
}

/** Validates, deduplicates, and merges exported visits, then rebuilds affected rollups. */
export async function importVisits(
  open: OpenDatabase,
  rawVisits: unknown[],
  now: number,
): Promise<{ summary: ImportSummary; dates: string[] }> {
  const limited = rawVisits.slice(0, MAX_IMPORT_VISITS);
  const valid: Visit[] = [];
  let skipped = Math.max(0, rawVisits.length - limited.length);
  for (const item of limited) {
    const parsed = parseArchivedVisit(item, now);
    if (parsed) {
      valid.push(parsed);
    } else {
      skipped += 1;
    }
  }

  let added = 0;
  let updated = 0;
  let minDate: string | undefined;
  let maxDate: string | undefined;
  const touched = new Set<string>();

  for (let offset = 0; offset < valid.length; offset += IMPORT_CHUNK) {
    const chunk = valid.slice(offset, offset + IMPORT_CHUNK);
    await runTransaction(open, ['visits'], 'readwrite', async (transaction) => {
      const store = transaction.objectStore('visits');
      for (const incoming of chunk) {
        const existing = await requestResult(store.get(incoming.id) as IDBRequest<StoredVisit | undefined>);
        if (existing) {
          if (!shouldReplace(existing, incoming)) {
            skipped += 1;
            continue;
          }
          updated += 1;
        } else {
          added += 1;
        }
        const stored: StoredVisit = { ...incoming, tabId: -1, documentId: 'import', receivedAt: now };
        store.put(stored);
        const [from, to] = visitDateBounds(incoming);
        if (!minDate || from < minDate) minDate = from;
        if (!maxDate || to > maxDate) maxDate = to;
        touched.add(from);
        touched.add(to);
      }
    });
  }

  if (minDate && maxDate) {
    await rebuildRollups(open, minDate, maxDate);
  }
  return { summary: { added, updated, skipped }, dates: [...touched].sort() };
}

/** Deletes a set of visits (e.g. one bogus sitting) and recomputes rollups for their dates. */
export async function deleteVisits(open: OpenDatabase, ids: string[]): Promise<{ deleted: number; dates: string[] }> {
  let deleted = 0;
  let minDate: string | undefined;
  let maxDate: string | undefined;
  const touched = new Set<string>();

  await runTransaction(open, ['visits'], 'readwrite', async (transaction) => {
    const store = transaction.objectStore('visits');
    for (const id of ids) {
      const existing = await requestResult(store.get(id) as IDBRequest<StoredVisit | undefined>);
      if (!existing) {
        continue;
      }
      store.delete(id);
      deleted += 1;
      const [from, to] = visitDateBounds(existing);
      if (!minDate || from < minDate) minDate = from;
      if (!maxDate || to > maxDate) maxDate = to;
      touched.add(from);
      touched.add(to);
    }
  });

  if (minDate && maxDate) {
    await rebuildRollups(open, minDate, maxDate);
  }
  return { deleted, dates: [...touched].sort() };
}

/** Fast database summary without loading all visit payloads into memory. */
export async function readStoreStats(open: OpenDatabase): Promise<StoreStats> {
  const [counts, lastExportedAt] = await Promise.all([
    runTransaction(open, ['visits', 'rollups'], 'readonly', async (transaction) => {
      const visitsStore = transaction.objectStore('visits');
      const totalVisits = await requestResult(visitsStore.count());
      const rollupKeys = await requestResult(transaction.objectStore('rollups').getAllKeys()) as [string, string][];
      const dates = new Set<string>();
      for (const key of rollupKeys) {
        if (Array.isArray(key) && typeof key[0] === 'string') {
          dates.add(key[0]);
        }
      }
      const sorted = [...dates].sort();
      return {
        totalVisits,
        recordedDays: sorted.length,
        oldestDate: sorted[0],
        newestDate: sorted[sorted.length - 1],
      };
    }),
    readLastExportedAt(open),
  ]);

  const stats: StoreStats = { totalVisits: counts.totalVisits, recordedDays: counts.recordedDays };
  if (counts.oldestDate) stats.oldestDate = counts.oldestDate;
  if (counts.newestDate) stats.newestDate = counts.newestDate;
  if (lastExportedAt !== undefined) stats.lastExportedAt = lastExportedAt;
  return stats;
}

/** Stamps `returnedSameTab = true` on a sitting's last visit when focus returns to the originating non-reel tab. */
export async function markReturnedSameTab(open: OpenDatabase, visitId: string): Promise<string[]> {
  return runTransaction(open, ['visits'], 'readwrite', async (transaction) => {
    const store = transaction.objectStore('visits');
    const current = await requestResult(store.get(visitId) as IDBRequest<StoredVisit | undefined>);
    if (!current || current.returnedSameTab) {
      return [];
    }
    store.put({ ...current, returnedSameTab: true });
    return [localDateKey(current.startedAt)];
  });
}
