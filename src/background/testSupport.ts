// Fixtures for background tests. Not imported by production code.

import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';

import { createDatabase, requestResult, runTransaction, type Database, type OpenDatabase } from './database';
import type { StoredVisit, Visit } from '../shared/visit';

Object.assign(globalThis, { IDBKeyRange });

/** Local 14:00 on 18 Oct 2026, away from day boundaries. */
export const NOW = new Date(2026, 9, 18, 14, 0, 0).getTime();

export function freshDatabase(): Database {
  return createDatabase(new IDBFactory());
}

let counter = 0;

export function uuid(): string {
  counter += 1;
  return `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
}

export function visitFixture(overrides: Partial<Visit> = {}): Visit {
  return {
    id: uuid(),
    platform: 'youtube',
    reelId: 'reel1',
    startedAt: NOW - 20_000,
    endedOffset: 10_000,
    activeMs: 8_000,
    spans: [{ from: 0, to: 5_000 }, { from: 6_000, to: 9_000 }],
    revision: 1,
    status: 'open',
    ...overrides,
  };
}

export function storedFixture(overrides: Partial<StoredVisit> = {}): StoredVisit {
  return { ...visitFixture(), tabId: 7, documentId: 'doc-7', receivedAt: NOW, ...overrides };
}

export function readAll<T>(open: OpenDatabase, store: string): Promise<T[]> {
  return runTransaction(open, [store], 'readonly', (transaction) =>
    requestResult(transaction.objectStore(store).getAll() as IDBRequest<T[]>));
}

export function putAll(open: OpenDatabase, store: string, records: unknown[]): Promise<void> {
  return runTransaction(open, [store], 'readwrite', async (transaction) => {
    const target = transaction.objectStore(store);
    for (const record of records) {
      target.put(record);
    }
  });
}

/** Wraps `open` so tests can count how many readwrite transactions a routine starts. */
export function countingOpen(open: OpenDatabase): { open: OpenDatabase; writes(): number } {
  let writes = 0;
  const counting: OpenDatabase = async () => {
    const database = await open();
    return new Proxy(database, {
      get(target, property) {
        if (property === 'transaction') {
          return (names: string | string[], mode?: IDBTransactionMode, options?: IDBTransactionOptions) => {
            if (mode === 'readwrite') {
              writes += 1;
            }
            return target.transaction(names, mode, options);
          };
        }
        const value = Reflect.get(target, property);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
  };
  return { open: counting, writes: () => writes };
}
