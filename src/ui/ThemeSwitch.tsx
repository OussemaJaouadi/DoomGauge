// System / Light / Dark. Applies at once, persists, mirrors to other open pages.

import { useEffect, useState } from 'react';

import { ToggleGroup, ToggleGroupItem } from './components/toggle-group';
import { copy } from './copy';
import { THEME_PREFERENCES, applyTheme, readTheme, saveTheme, watchTheme, type ThemePreference } from './theme';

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

export function ThemeSwitch() {
  const [preference, choose] = useTheme();
  return (
    <ToggleGroup type="single" value={preference} onValueChange={(next) => { if (next) choose(next as ThemePreference); }} aria-label={copy.theme.group}>
      {THEME_PREFERENCES.map((option) => <ToggleGroupItem key={option} value={option} className="text-sm">{copy.theme[option]}</ToggleGroupItem>)}
    </ToggleGroup>
  );
}
