// React hooks for display settings, single-source Mirror/Domain config, Day Markers, and Store stats.

import { useCallback, useEffect, useState } from 'react';

import { readMarkers, readMirror, readStoreStats, saveMarker, saveMirror } from '#activity';
import type { StoreStats } from '../../shared/messages';
import { DEFAULT_MIRROR_CONFIG, type DayMarker, type DayMarkers, type MirrorConfig } from '../../shared/mirror';
import { applyQuietMode, readSettings, saveSettings, watchSettings, type Settings } from '../settings';

export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const [settings, setSettings] = useState<Settings>(() => readSettings());
  useEffect(() => {
    applyQuietMode(settings.quietMode);
  }, [settings.quietMode]);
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

export function useMirrorConfig(onSyncDisplay?: (patch: Partial<Settings>) => void): {
  config: MirrorConfig;
  update: (patch: Partial<MirrorConfig>) => void;
} {
  const [config, setConfig] = useState<MirrorConfig>(() => {
    const cached = readSettings();
    return {
      ...DEFAULT_MIRROR_CONFIG,
      sessionGapMs: cached.sessionGapMs,
      windDownMinutes: cached.windDownMinutes,
    };
  });

  useEffect(() => {
    let cancelled = false;
    void readMirror().then(
      (stored) => {
        if (cancelled) return;
        setConfig(stored);
        onSyncDisplay?.({ sessionGapMs: stored.sessionGapMs, windDownMinutes: stored.windDownMinutes });
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [onSyncDisplay]);

  const update = useCallback((patch: Partial<MirrorConfig>) => {
    setConfig((previous) => {
      const next = { ...previous, ...patch };
      if (patch.sessionGapMs !== undefined || patch.windDownMinutes !== undefined) {
        onSyncDisplay?.({ sessionGapMs: next.sessionGapMs, windDownMinutes: next.windDownMinutes });
      }
      void saveMirror(next).catch(() => undefined);
      return next;
    });
  }, [onSyncDisplay]);

  return { config, update };
}

export function useDayMarkers(): {
  markers: DayMarkers;
  toggle: (date: string, marker: DayMarker) => void;
} {
  const [markers, setMarkers] = useState<DayMarkers>({});
  useEffect(() => {
    let cancelled = false;
    void readMarkers().then((stored) => { if (!cancelled) setMarkers(stored); }, () => undefined);
    return () => { cancelled = true; };
  }, []);

  const toggle = useCallback((date: string, marker: DayMarker) => {
    setMarkers((prev) => {
      const nextVal = prev[date] === marker ? null : marker;
      const copy = { ...prev };
      if (nextVal === null) delete copy[date];
      else copy[date] = nextVal;
      void saveMarker(date, nextVal).then((saved) => setMarkers(saved), () => undefined);
      return copy;
    });
  }, []);

  return { markers, toggle };
}

export function useStoreStats(): { stats?: StoreStats; refresh: () => void } {
  const [stats, setStats] = useState<StoreStats | undefined>(undefined);
  const refresh = useCallback(() => {
    void readStoreStats().then(setStats, () => undefined);
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  return { stats, refresh };
}
