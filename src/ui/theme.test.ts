import { describe, expect, test } from 'bun:test';

import { THEME_KEY, applyTheme, readTheme, saveTheme } from './theme';

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, value); },
    map,
  };
}

describe('readTheme', () => {
  test('returns the stored preference or system', () => {
    expect(readTheme(memoryStorage({ [THEME_KEY]: 'dark' }))).toBe('dark');
    expect(readTheme(memoryStorage({ [THEME_KEY]: 'purple' }))).toBe('system');
    expect(readTheme(memoryStorage())).toBe('system');
    expect(readTheme(undefined)).toBe('system');
  });

  test('a throwing storage still yields system', () => {
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => undefined };
    expect(readTheme(broken)).toBe('system');
  });
});

describe('saveTheme', () => {
  test('persists and reports failure without throwing', () => {
    const store = memoryStorage();
    expect(saveTheme('light', store)).toBe(true);
    expect(store.map.get(THEME_KEY)).toBe('light');
    const broken = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
    expect(saveTheme('dark', broken)).toBe(false);
    expect(saveTheme('dark', undefined)).toBe(false);
  });
});

describe('applyTheme', () => {
  test('sets the attribute for explicit themes and clears it for system', () => {
    const attributes = new Map<string, string>();
    const root = {
      setAttribute: (name: string, value: string) => { attributes.set(name, value); },
      removeAttribute: (name: string) => { attributes.delete(name); },
    } as unknown as HTMLElement;
    applyTheme('dark', root);
    expect(attributes.get('data-theme')).toBe('dark');
    applyTheme('system', root);
    expect(attributes.has('data-theme')).toBe(false);
  });
});
