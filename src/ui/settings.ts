// Settings that change what the numbers mean (R22). Stored like the theme: extension-origin
// localStorage, one key each, mirrored to other open pages through the storage event.

import type { NightWindow } from './analysis/nights';

export const SESSION_GAPS_MS = [60_000, 180_000, 300_000] as const;
export type SessionGapMs = (typeof SESSION_GAPS_MS)[number];
export const NIGHT_WINDOWS = ['18-6', '22-6'] as const;
export type NightWindowKey = (typeof NIGHT_WINDOWS)[number];
export const OPEN_ON = ['overview', 'trends', 'time'] as const;
export type OpenOn = (typeof OPEN_ON)[number];

export interface Settings {
  sessionGapMs: SessionGapMs;
  nightWindow: NightWindowKey;
  openOn: OpenOn;
  /** Shown on the account block; never leaves the browser. */
  displayName: string;
}

export const MAX_NAME_LENGTH = 40;
export const DEFAULT_SETTINGS: Settings = { sessionGapMs: 180_000, nightWindow: '18-6', openOn: 'overview', displayName: 'You' };

const KEYS = {
  sessionGapMs: 'doomgauge.sessionGap',
  nightWindow: 'doomgauge.nightWindow',
  openOn: 'doomgauge.openOn',
  displayName: 'doomgauge.name',
} as const;

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function storage(): StorageLike | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function nightWindowOf(key: NightWindowKey): NightWindow {
  return key === '22-6' ? { startHour: 22, endHour: 6 } : { startHour: 18, endHour: 6 };
}

const UNSAFE_NAME_CHARS = /[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;

function sanitizeName(raw: string | null | undefined): string {
  const cleaned = (raw ?? '').replace(UNSAFE_NAME_CHARS, '').trim().slice(0, MAX_NAME_LENGTH);
  return cleaned || DEFAULT_SETTINGS.displayName;
}

export function readSettings(store: StorageLike | undefined = storage()): Settings {
  const settings: Settings = { ...DEFAULT_SETTINGS };
  try {
    const gap = Number(store?.getItem(KEYS.sessionGapMs));
    if ((SESSION_GAPS_MS as readonly number[]).includes(gap)) {
      settings.sessionGapMs = gap as SessionGapMs;
    }
    const night = store?.getItem(KEYS.nightWindow);
    if ((NIGHT_WINDOWS as readonly string[]).includes(night ?? '')) {
      settings.nightWindow = night as NightWindowKey;
    }
    const open = store?.getItem(KEYS.openOn);
    if ((OPEN_ON as readonly string[]).includes(open ?? '')) {
      settings.openOn = open as OpenOn;
    }
    settings.displayName = sanitizeName(store?.getItem(KEYS.displayName));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
  return settings;
}

export function saveSettings(next: Settings, store: StorageLike | undefined = storage()): void {
  try {
    store?.setItem(KEYS.sessionGapMs, String(next.sessionGapMs));
    store?.setItem(KEYS.nightWindow, next.nightWindow);
    store?.setItem(KEYS.openOn, next.openOn);
    store?.setItem(KEYS.displayName, sanitizeName(next.displayName));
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
