// Local display preferences (extension-origin localStorage, mirrored across open pages).
// Domain/mirror settings (windDownMinutes, sessionGapMs, mirror mode) live in IndexedDB `meta`
// via `#activity` so Popup, App, Worker, and Collectors share one single source of truth.

import { DEFAULT_MIRROR_CONFIG, SESSION_GAPS_MS, WIND_DOWN_MINUTES, type SessionGapMs, type WindDownMinutes } from '../shared/mirror';
import type { RibbonMode } from './app/WeightRibbon';

export const OPEN_ON = ['today', 'sittings', 'trends'] as const;
export type OpenOn = (typeof OPEN_ON)[number];

export interface Settings {
  openOn: OpenOn;
  quietMode: boolean;
  ribbonMode: RibbonMode;
  personalRuler: boolean;
  /** Cached mirror copies for immediate first-paint before IDB resolves. */
  sessionGapMs: SessionGapMs;
  windDownMinutes: WindDownMinutes;
}

export const DEFAULT_SETTINGS: Settings = {
  openOn: 'today',
  quietMode: false,
  ribbonMode: 'weight',
  personalRuler: false,
  sessionGapMs: DEFAULT_MIRROR_CONFIG.sessionGapMs,
  windDownMinutes: DEFAULT_MIRROR_CONFIG.windDownMinutes,
};

const KEYS = {
  openOn: 'doomgauge.openOn',
  quietMode: 'doomgauge.quietMode',
  ribbonMode: 'doomgauge.ribbonMode',
  personalRuler: 'doomgauge.personalRuler',
  sessionGapMs: 'doomgauge.sessionGap',
  windDownMinutes: 'doomgauge.windDownMinutes',
} as const;

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function storage(): StorageLike | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function applyQuietMode(quiet: boolean): void {
  if (typeof document === 'undefined') return;
  if (quiet) document.documentElement.setAttribute('data-quiet', 'true');
  else document.documentElement.removeAttribute('data-quiet');
}

export function readSettings(store: StorageLike | undefined = storage()): Settings {
  const settings: Settings = { ...DEFAULT_SETTINGS };
  try {
    const open = store?.getItem(KEYS.openOn);
    if ((OPEN_ON as readonly string[]).includes(open ?? '')) settings.openOn = open as OpenOn;
    settings.quietMode = store?.getItem(KEYS.quietMode) === '1';
    const ribbon = store?.getItem(KEYS.ribbonMode);
    if (ribbon === 'weight' || ribbon === 'clock') settings.ribbonMode = ribbon;
    settings.personalRuler = store?.getItem(KEYS.personalRuler) === '1';
    const gap = Number(store?.getItem(KEYS.sessionGapMs));
    if ((SESSION_GAPS_MS as readonly number[]).includes(gap)) settings.sessionGapMs = gap as SessionGapMs;
    const windDown = Number(store?.getItem(KEYS.windDownMinutes));
    if ((WIND_DOWN_MINUTES as readonly number[]).includes(windDown)) settings.windDownMinutes = windDown as WindDownMinutes;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
  return settings;
}

export function saveSettings(next: Settings, store: StorageLike | undefined = storage()): void {
  try {
    store?.setItem(KEYS.openOn, next.openOn);
    store?.setItem(KEYS.quietMode, next.quietMode ? '1' : '0');
    store?.setItem(KEYS.ribbonMode, next.ribbonMode);
    store?.setItem(KEYS.personalRuler, next.personalRuler ? '1' : '0');
    store?.setItem(KEYS.sessionGapMs, String(next.sessionGapMs));
    store?.setItem(KEYS.windDownMinutes, String(next.windDownMinutes));
  } catch {
    // Storage may be unavailable; in-memory choice still applies.
  }
}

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

export { SESSION_GAPS_MS, type SessionGapMs };
