// The only IndexedDB client in the extension. One connection per service-worker lifetime,
// strict-durability writes, and acknowledgement only after a transaction commits.

export const DATABASE_NAME = 'doomgauge-v2';
/** Native IndexedDB version doubles as the schema version. Upgrades are additive. */
export const SCHEMA_VERSION = 1;
const SCHEMA_KEY = 'schema-version';

export class StorageError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'StorageError';
  }
}

export type OpenDatabase = () => Promise<IDBDatabase>;

export interface Database {
  open: OpenDatabase;
  close(): Promise<void>;
}

function upgrade(database: IDBDatabase, transaction: IDBTransaction, oldVersion: number): void {
  if (oldVersion < 1) {
    const visits = database.createObjectStore('visits', { keyPath: 'id' });
    visits.createIndex('by_status', 'status');
    visits.createIndex('by_startedAt', 'startedAt');
    database.createObjectStore('rollups', { keyPath: ['date', 'platform'] });
    database.createObjectStore('meta');
  }
  transaction.objectStore('meta').put(SCHEMA_VERSION, SCHEMA_KEY);
}

function openOnce(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = factory.open(DATABASE_NAME, SCHEMA_VERSION);
    } catch (cause) {
      reject(cause);
      return;
    }
    request.onupgradeneeded = (event) => {
      try {
        upgrade(request.result, request.transaction!, event.oldVersion);
      } catch (cause) {
        reject(cause);
        request.transaction?.abort();
      }
    };
    // A database created by a newer build fails here with VersionError and stays untouched.
    request.onerror = () => reject(request.error ?? new Error('Opening the local database failed.'));
    request.onblocked = () => reject(new Error('Local database upgrade blocked. Close other extension pages and retry.'));
    request.onsuccess = () => resolve(request.result);
  });
}

/** Shares one connection; a failed open is forgotten so the next call retries. */
export function createDatabase(factory: IDBFactory = indexedDB): Database {
  let pending: Promise<IDBDatabase> | undefined;

  const open: OpenDatabase = () => {
    if (pending) {
      return pending;
    }
    const attempt: Promise<IDBDatabase> = openOnce(factory).then(
      (database) => {
        const invalidate = () => {
          if (pending === attempt) {
            pending = undefined;
          }
        };
        database.onversionchange = () => {
          database.close();
          invalidate();
        };
        database.onclose = invalidate;
        return database;
      },
      (cause: unknown) => {
        if (pending === attempt) {
          pending = undefined;
        }
        throw cause;
      },
    );
    pending = attempt;
    return attempt;
  };

  const close = async () => {
    const current = pending;
    pending = undefined;
    if (!current) {
      return;
    }
    try {
      const database = await current;
      database.close();
    } catch {
      // A connection that never opened has nothing to close.
    }
  };

  return { open, close };
}

export function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function abortQuietly(transaction: IDBTransaction): void {
  try {
    transaction.abort();
  } catch {
    // Already finished.
  }
}

/** Resolves after `oncomplete`, so an acknowledgement always means a committed write. */
export async function runTransaction<T>(
  open: OpenDatabase,
  stores: string[],
  mode: IDBTransactionMode,
  run: (transaction: IDBTransaction) => Promise<T>,
  durability: IDBTransactionDurability = 'strict',
): Promise<T> {
  let database: IDBDatabase;
  try {
    database = await open();
  } catch (cause) {
    throw new StorageError('Local database unavailable.', { cause });
  }
  const options = mode === 'readwrite' ? { durability } : undefined;
  let transaction: IDBTransaction;
  try {
    transaction = database.transaction(stores, mode, options);
  } catch (cause) {
    throw new StorageError('Could not start a local transaction.', { cause });
  }
  const completion = new Promise<unknown>((resolve) => {
    transaction.oncomplete = () => resolve(null);
    transaction.onabort = () => resolve(transaction.error ?? new Error('Transaction aborted.'));
    transaction.onerror = () => resolve(transaction.error ?? new Error('Transaction failed.'));
  });
  try {
    const result = await run(transaction);
    const error = await completion;
    if (error) {
      throw error;
    }
    return result;
  } catch (cause) {
    abortQuietly(transaction);
    throw cause instanceof StorageError ? cause : new StorageError('Local transaction failed.', { cause });
  }
}
