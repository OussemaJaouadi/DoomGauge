import { describe, expect, test } from 'bun:test';
import { IDBFactory } from 'fake-indexeddb';

import { DATABASE_NAME, SCHEMA_VERSION, createDatabase, requestResult, runTransaction } from './database';
import { readAll } from './testSupport';

function rawOpen(factory: IDBFactory, version?: number, onUpgrade?: (database: IDBDatabase) => void): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DATABASE_NAME, version);
    request.onupgradeneeded = () => onUpgrade?.(request.result);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

describe('createDatabase', () => {
  test('creates the schema and records its version', async () => {
    const database = createDatabase(new IDBFactory());
    const connection = await database.open();
    expect([...connection.objectStoreNames].sort()).toEqual(['meta', 'rollups', 'visits']);
    const visits = connection.transaction('visits').objectStore('visits');
    expect([...visits.indexNames].sort()).toEqual(['by_startedAt', 'by_status']);
    const version = await requestResult(connection.transaction('meta').objectStore('meta').get('schema-version'));
    expect(version).toBe(SCHEMA_VERSION);
    expect(connection.version).toBe(SCHEMA_VERSION);
  });

  test('shares one connection across calls', async () => {
    const database = createDatabase(new IDBFactory());
    const [first, second] = await Promise.all([database.open(), database.open()]);
    expect(first).toBe(second);
    expect(await database.open()).toBe(first);
  });

  test('forgets a failed open so the next call retries', async () => {
    const factory = new IDBFactory();
    let fail = true;
    const flaky = {
      open: (name: string, version?: number) => {
        if (fail) {
          throw new Error('disk on fire');
        }
        return factory.open(name, version);
      },
    } as unknown as IDBFactory;
    const database = createDatabase(flaky);
    await expect(database.open()).rejects.toThrow('disk on fire');
    fail = false;
    const connection = await database.open();
    expect(connection.objectStoreNames.contains('visits')).toBe(true);
  });

  test('refuses a database from a newer build and leaves it untouched', async () => {
    const factory = new IDBFactory();
    const future = await rawOpen(factory, SCHEMA_VERSION + 4, (db) => {
      db.createObjectStore('future');
    });
    future.close();
    const database = createDatabase(factory);
    await expect(database.open()).rejects.toBeDefined();
    const check = await rawOpen(factory);
    expect(check.version).toBe(SCHEMA_VERSION + 4);
    expect([...check.objectStoreNames]).toEqual(['future']);
    check.close();
  });

  test('close drops the shared connection', async () => {
    const database = createDatabase(new IDBFactory());
    const first = await database.open();
    await database.close();
    const second = await database.open();
    expect(second).not.toBe(first);
  });
});

describe('runTransaction', () => {
  test('a thrown error aborts the transaction and persists nothing', async () => {
    const database = createDatabase(new IDBFactory());
    const attempt = runTransaction(database.open, ['meta'], 'readwrite', async (transaction) => {
      transaction.objectStore('meta').put('value', 'key');
      throw new Error('halfway');
    });
    await expect(attempt).rejects.toThrow('Local transaction failed.');
    const meta = await readAll<unknown>(database.open, 'meta');
    expect(meta).toEqual([SCHEMA_VERSION]);
  });

  test('resolves after commit so a following read sees the write', async () => {
    const database = createDatabase(new IDBFactory());
    await runTransaction(database.open, ['meta'], 'readwrite', async (transaction) => {
      transaction.objectStore('meta').put('value', 'key');
    });
    const value = await runTransaction(database.open, ['meta'], 'readonly', (transaction) =>
      requestResult(transaction.objectStore('meta').get('key')));
    expect(value).toBe('value');
  });

  test('wraps an unavailable database as a storage error', async () => {
    const broken = createDatabase({ open: () => { throw new Error('nope'); } } as unknown as IDBFactory);
    await expect(runTransaction(broken.open, ['meta'], 'readonly', async () => 1)).rejects.toThrow('Local database unavailable.');
  });
});
