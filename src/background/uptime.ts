// Uptime windows (R21): when the worker was alive at all. Ticks join when close together, so a
// page can tell a gap the browser witnessed from one it did not.

import { requestResult, runTransaction, type OpenDatabase } from './database';
import type { UptimeWindow } from '../shared/messages';

export const UPTIME_KEY = 'uptime';
/** Ticks closer than this extend the current window. */
export const JOIN_MS = 20 * 60_000;
/** At most one write per this interval. */
export const TICK_MS = 60_000;
export const MAX_WINDOWS = 5000;

export interface Uptime {
  /** Cheap to call anywhere; writes at most once a minute. */
  tick(): void;
  /** Windows overlapping `[fromMs, toMs]`. */
  windows(fromMs: number, toMs: number): Promise<UptimeWindow[]>;
  /** Resolves once pending writes have landed; tests and shutdown. */
  settle(): Promise<void>;
}

export function createUptime(open: OpenDatabase, now: () => number = () => Date.now()): Uptime {
  let cache: UptimeWindow[] | undefined;
  let lastTick = -Infinity;
  let chain: Promise<void> = Promise.resolve();

  async function load(): Promise<UptimeWindow[]> {
    if (!cache) {
      const stored = await runTransaction(open, ['meta'], 'readonly', (transaction) =>
        requestResult(transaction.objectStore('meta').get(UPTIME_KEY) as IDBRequest<UptimeWindow[] | undefined>));
      cache = Array.isArray(stored) ? stored : [];
    }
    return cache;
  }

  async function record(at: number): Promise<void> {
    const windows = await load();
    const last = windows[windows.length - 1];
    if (last && at >= last.from && at - last.to < JOIN_MS) {
      last.to = Math.max(last.to, at);
    } else {
      windows.push({ from: at, to: at });
      if (windows.length > MAX_WINDOWS) {
        windows.splice(0, windows.length - MAX_WINDOWS);
      }
    }
    await runTransaction(open, ['meta'], 'readwrite', async (transaction) => {
      transaction.objectStore('meta').put(windows, UPTIME_KEY);
    }, 'relaxed');
  }

  return {
    tick() {
      const at = now();
      if (at - lastTick < TICK_MS) {
        return;
      }
      lastTick = at;
      chain = chain.then(() => record(at)).catch((cause: unknown) => {
        console.error('[DoomGauge] uptime tick failed', cause);
      });
    },
    async windows(fromMs, toMs) {
      await chain;
      return (await load()).filter((window) => window.to >= fromMs && window.from <= toMs);
    },
    settle() {
      return chain;
    },
  };
}
