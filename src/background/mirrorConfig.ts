// Persists the opt-in Reel Mirror config, optional day markers, and export timestamp
// in IndexedDB `meta` so pages, worker, and collectors share one source of truth.

import { requestResult, runTransaction, type OpenDatabase } from './database';
import {
  DEFAULT_MIRROR_CONFIG,
  parseDayMarkers,
  parseMirrorConfig,
  type DayMarker,
  type DayMarkers,
  type MirrorConfig,
} from '../shared/mirror';

const MIRROR_KEY = 'mirror';
const MARKERS_KEY = 'day-markers';
const LAST_EXPORTED_KEY = 'last-exported-at';

export async function readMirrorConfig(open: OpenDatabase): Promise<MirrorConfig> {
  const stored = await runTransaction(open, ['meta'], 'readonly', (transaction) =>
    requestResult(transaction.objectStore('meta').get(MIRROR_KEY) as IDBRequest<unknown>));
  return parseMirrorConfig(stored) ?? { ...DEFAULT_MIRROR_CONFIG };
}

export async function writeMirrorConfig(open: OpenDatabase, config: MirrorConfig): Promise<MirrorConfig> {
  await runTransaction(open, ['meta'], 'readwrite', async (transaction) => {
    transaction.objectStore('meta').put(config, MIRROR_KEY);
  });
  return config;
}

export async function readDayMarkers(open: OpenDatabase): Promise<DayMarkers> {
  const stored = await runTransaction(open, ['meta'], 'readonly', (transaction) =>
    requestResult(transaction.objectStore('meta').get(MARKERS_KEY) as IDBRequest<unknown>));
  return parseDayMarkers(stored);
}

export async function writeDayMarker(open: OpenDatabase, date: string, marker: DayMarker | null): Promise<DayMarkers> {
  return runTransaction(open, ['meta'], 'readwrite', async (transaction) => {
    const store = transaction.objectStore('meta');
    const current = parseDayMarkers(await requestResult(store.get(MARKERS_KEY) as IDBRequest<unknown>));
    if (marker === null) {
      delete current[date];
    } else {
      current[date] = marker;
    }
    store.put(current, MARKERS_KEY);
    return current;
  });
}

export async function readLastExportedAt(open: OpenDatabase): Promise<number | undefined> {
  const stored = await runTransaction(open, ['meta'], 'readonly', (transaction) =>
    requestResult(transaction.objectStore('meta').get(LAST_EXPORTED_KEY) as IDBRequest<unknown>));
  return typeof stored === 'number' && Number.isSafeInteger(stored) && stored > 0 ? stored : undefined;
}

export async function writeLastExportedAt(open: OpenDatabase, timestamp: number): Promise<number> {
  await runTransaction(open, ['meta'], 'readwrite', async (transaction) => {
    transaction.objectStore('meta').put(timestamp, LAST_EXPORTED_KEY);
  });
  return timestamp;
}
