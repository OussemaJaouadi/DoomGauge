// Local display settings (extension-origin localStorage, mirrored across open pages).
// Opt-in Reel Mirror settings live in IndexedDB `meta` via `#activity` so collectors can read them.

import { WIND_DOWN_MINUTES, type WindDownMinutes } from '../shared/mirror';
import type { NightWindow } from './analysis/nights';

export const SESSION_GAPS_MS = [60_000, 180_000, 300_000] as const;
export type SessionGapMs = (typeof SESSION_GAPS_MS)[number];
export const OPEN_ON = ['today', 'sittings', 'trends'] as const;
export type OpenOn = (typeof OPEN_ON)[number];

export interface Settings {
  sessionGapMs: SessionGapMs;
  windDownMinutes: WindDownMinutes;
  openOn: OpenOn;
}

export const DEFAULT_SETTINGS: Settings = {
  sessionGapMs: 180_000,
  windDownMinutes: 23 * 60,
  openOn: 'today',
};

const KEYS = {
  sessionGapMs: 'doomgauge.sessionGap',
  windDownMinutes: 'doomgauge.windDownMinutes',
  openOn: 'doomgauge.openOn',
} as const;

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function storage(): StorageLike | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function nightWindowOf(windDownMinutes: WindDownMinutes): NightWindow {
  return { startHour: Math.floor(windDownMinutes / 60) % 24, endHour: 6 };
}

export function readSettings(store: StorageLike | undefined = storage()): Settings {
  const settings: Settings = { ...DEFAULT_SETTINGS };
  try {
    const gap = Number(store?.getItem(KEYS.sessionGapMs));
    if ((SESSION_GAPS_MS as readonly number[]).includes(gap)) {
      settings.sessionGapMs = gap as SessionGapMs;
    }
    const windDown = Number(store?.getItem(KEYS.windDownMinutes));
    if ((WIND_DOWN_MINUTES as readonly number[]).includes(windDown)) {
      settings.windDownMinutes = windDown as WindDownMinutes;
    }
    const open = store?.getItem(KEYS.openOn);
    if ((OPEN_ON as readonly string[]).includes(open ?? '')) {
      settings.openOn = open as OpenOn;
    }
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
  return settings;
}

export function saveSettings(next: Settings, store: StorageLike | undefined = storage()): void {
  try {
    store?.setItem(KEYS.sessionGapMs, String(next.sessionGapMs));
    store?.setItem(KEYS.windDownMinutes, String(next.windDownMinutes));
    store?.setItem(KEYS.openOn, next.openOn);
  } catch {
    // Storage may be unavailable; the in-memory choice still applies to this page.
  }
}

/** Calls `listener` when another page changes a setting. Returns the unsubscribe function. */
export function watchSettings(listener: (settings: Settings) => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || (Object.values(KEYS) as string[]).includes(event.key)) {
      listener(readSettings());
    }
  };
  try {
    globalThis.addEventListener('storage', onStorage);
    return () => globalThis.removeEventListener('storage', onStorage);
  } catch {
    return () => undefined;
  }
}
