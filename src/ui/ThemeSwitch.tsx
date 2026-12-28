// System / Light / Dark hook. Applies at once, persists, mirrors to other open pages.

import { useEffect, useState } from 'react';

import { applyTheme, readTheme, saveTheme, watchTheme, type ThemePreference } from './theme';

export function useTheme(): [ThemePreference, (preference: ThemePreference) => void] {
  const [preference, setPreference] = useState<ThemePreference>(() => readTheme());
  useEffect(() => watchTheme((next) => {
    applyTheme(next);
    setPreference(next);
  }), []);
  const choose = (next: ThemePreference) => {
    applyTheme(next);
    setPreference(next);
    saveTheme(next);
  };
  return [preference, choose];
}
