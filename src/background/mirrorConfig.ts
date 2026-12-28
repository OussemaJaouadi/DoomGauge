// Persists the opt-in Reel Mirror configuration in IndexedDB `meta` so both extension pages
// and content scripts share it without adding `chrome.storage` permissions.

import { requestResult, runTransaction, type OpenDatabase } from './database';
import { DEFAULT_MIRROR_CONFIG, parseMirrorConfig, type MirrorConfig } from '../shared/mirror';

const MIRROR_KEY = 'mirror';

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
