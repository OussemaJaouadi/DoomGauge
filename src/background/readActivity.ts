// Reads rollups for a date range, pages through raw visits for export, and tells open pages
// when dates change.

import { requestResult, runTransaction, type OpenDatabase } from './database';
import type { ActivityChanged, VisitCursor } from '../shared/messages';
import type { DayRollup, StoredVisit, Visit } from '../shared/visit';

/** Rows stored for `[fromDate, toDate]`; missing rows are zero and left to the UI to fill. */
export function readRollups(open: OpenDatabase, fromDate: string, toDate: string): Promise<DayRollup[]> {
  return runTransaction(open, ['rollups'], 'readonly', (transaction) => {
    const range = IDBKeyRange.bound([fromDate, ''], [toDate, '￿']);
    return requestResult(transaction.objectStore('rollups').getAll(range) as IDBRequest<DayRollup[]>);
  });
}

/** The visit without its background envelope; field by field so nothing else can leak. */
function publicVisit(stored: StoredVisit): Visit {
  const visit: Visit = {
    id: stored.id,
    platform: stored.platform,
    startedAt: stored.startedAt,
    endedOffset: stored.endedOffset,
    activeMs: stored.activeMs,
    spans: stored.spans,
    revision: stored.revision,
    status: stored.status,
  };
  if (stored.reelId !== undefined) {
    visit.reelId = stored.reelId;
  }
  if (stored.videoMs !== undefined) {
    visit.videoMs = stored.videoMs;
  }
  if (stored.passes !== undefined) {
    visit.passes = stored.passes;
  }
  if (stored.back !== undefined) {
    visit.back = stored.back;
  }
  if (stored.entry !== undefined) {
    visit.entry = stored.entry;
  }
  if (stored.endCause !== undefined) {
    visit.endCause = stored.endCause;
  }
  if (stored.rate !== undefined) {
    visit.rate = stored.rate;
  }
  if (stored.mutedMs !== undefined) {
    visit.mutedMs = stored.mutedMs;
  }
  if (stored.loops !== undefined) {
    visit.loops = stored.loops;
  }
  if (stored.seeks !== undefined) {
    visit.seeks = stored.seeks;
  }
  if (stored.switchBurst !== undefined) {
    visit.switchBurst = stored.switchBurst;
  }
  if (stored.returnedSameTab !== undefined) {
    visit.returnedSameTab = stored.returnedSameTab;
  }
  return visit;
}

/** Start-time window `[fromMs, toMs)` in epoch ms. */
export interface VisitWindow {
  fromMs: number;
  toMs: number;
}

function keyRange(after: VisitCursor | undefined, window: VisitWindow | undefined): IDBKeyRange | null {
  const lower = after === undefined ? window?.fromMs : Math.max(after.startedAt, window?.fromMs ?? -Infinity);
  if (lower === undefined) {
    return window ? IDBKeyRange.upperBound(window.toMs, true) : null;
  }
  return window ? IDBKeyRange.bound(lower, window.toMs, false, true) : IDBKeyRange.lowerBound(lower);
}

/**
 * One page of visits in `(startedAt, id)` order, strictly after `after`, inside `window` when given.
 * The index cursor walks ties in primary-key order, so a cursor made from the last row of a page
 * never skips a visit.
 */
export function readVisits(
  open: OpenDatabase,
  after: VisitCursor | undefined,
  limit: number,
  window?: VisitWindow,
): Promise<Visit[]> {
  if (limit <= 0) {
    return Promise.resolve([]);
  }
  if (after === undefined) {
    return runTransaction(open, ['visits'], 'readonly', async (transaction) => {
      const index = transaction.objectStore('visits').index('by_startedAt');
      const rows = await requestResult(index.getAll(keyRange(undefined, window), limit) as IDBRequest<StoredVisit[]>);
      return rows.map(publicVisit);
    });
  }
  return runTransaction(open, ['visits'], 'readonly', (transaction) => new Promise((resolve, reject) => {
    const index = transaction.objectStore('visits').index('by_startedAt');
    const request = index.openCursor(keyRange(after, window));
    const visits: Visit[] = [];
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) {
        resolve(visits);
        return;
      }
      const stored = cursor.value as StoredVisit;
      const atOrBeforeCursor = stored.startedAt === after.startedAt && stored.id <= after.id;
      if (!atOrBeforeCursor) {
        visits.push(publicVisit(stored));
      }
      if (visits.length >= limit) {
        resolve(visits);
        return;
      }
      cursor.continue();
    };
  }));
}

export interface ChangeBroadcaster {
  notify(dates: string[]): void;
  flush(): void;
}

/** Coalesces change notices so a burst of saves produces one message. */
export function createChangeBroadcaster(
  send: (message: ActivityChanged) => void,
  delayMs = 500,
): ChangeBroadcaster {
  const pending = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const flush = () => {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
    if (pending.size === 0) {
      return;
    }
    const dates = [...pending].sort();
    pending.clear();
    send({ type: 'activity:changed', dates });
  };

  const notify = (dates: string[]) => {
    for (const date of dates) {
      pending.add(date);
    }
    if (pending.size > 0 && timer === undefined) {
      timer = setTimeout(flush, delayMs);
    }
  };

  return { notify, flush };
}
