// React hooks for extension settings and the opt-in Reel Mirror config.

import { useCallback, useEffect, useState } from 'react';

import { readMirror, saveMirror } from '#activity';
import { DEFAULT_MIRROR_CONFIG, type MirrorConfig } from '../../shared/mirror';
import { readSettings, saveSettings, watchSettings, type Settings } from '../settings';

export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const [settings, setSettings] = useState<Settings>(() => readSettings());
  useEffect(() => watchSettings(setSettings), []);
  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((previous) => {
      const next = { ...previous, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);
  return [settings, update];
}

export function useMirrorConfig(): { config: MirrorConfig; update: (patch: Partial<MirrorConfig>) => void } {
  const [config, setConfig] = useState<MirrorConfig>(() => ({ ...DEFAULT_MIRROR_CONFIG }));
  useEffect(() => {
    let cancelled = false;
    void readMirror().then(
      (stored) => {
        if (!cancelled) {
          setConfig(stored);
        }
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, []);
  const update = useCallback((patch: Partial<MirrorConfig>) => {
    setConfig((previous) => {
      const next = { ...previous, ...patch };
      void saveMirror(next).catch(() => undefined);
      return next;
    });
  }, []);
  return { config, update };
}
