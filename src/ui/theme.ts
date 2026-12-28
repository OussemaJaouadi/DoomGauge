// Theme preference: System, Light or Dark. Stored on the extension origin, applied before first paint,
// mirrored to other open extension pages through the storage event.

export type ThemePreference = 'system' | 'light' | 'dark';
export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];
export const THEME_KEY = 'doomgauge.theme';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function storage(): StorageLike | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && (THEME_PREFERENCES as readonly string[]).includes(value);
}

export function readTheme(store: StorageLike | undefined = storage()): ThemePreference {
  try {
    const stored = store?.getItem(THEME_KEY);
    return isThemePreference(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
}

/** Returns false when the choice could not be persisted; the page still applies it. */
export function saveTheme(preference: ThemePreference, store: StorageLike | undefined = storage()): boolean {
  try {
    store?.setItem(THEME_KEY, preference);
    return store !== undefined;
  } catch {
    return false;
  }
}

export function applyTheme(preference: ThemePreference, root: HTMLElement = document.documentElement): void {
  if (preference === 'system') {
    root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', preference);
  }
}

/** Calls back when another extension page changes the preference. */
export function watchTheme(onChange: (preference: ThemePreference) => void): () => void {
  const handler = (event: StorageEvent) => {
    if (event.key === THEME_KEY && isThemePreference(event.newValue)) {
      onChange(event.newValue);
    }
    if (event.key === THEME_KEY && event.newValue === null) {
      onChange('system');
    }
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}
