// Settings as React state: read once, saved on change, mirrored from other pages.

import { useCallback, useEffect, useState } from 'react';

import { readSettings, saveSettings, watchSettings, type Settings } from '../settings';

export function useSettings(): [Settings, (next: Partial<Settings>) => void] {
  const [settings, setSettings] = useState<Settings>(() => readSettings());
  useEffect(() => watchSettings(setSettings), []);
  const update = useCallback((next: Partial<Settings>) => {
    setSettings((previous) => {
      const merged = { ...previous, ...next };
      saveSettings(merged);
      return merged;
    });
  }, []);
  return [settings, update];
}
