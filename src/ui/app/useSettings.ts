// React hooks for display settings, single-source Mirror/Domain config, Day Markers, and Store stats.

import { useCallback, useEffect, useRef, useState } from 'react';

import { readMarkers, readMirror, readStoreStats, saveMarker, saveMirror } from '#activity';
import type { StoreStats } from '../../shared/messages';
import { DEFAULT_MIRROR_CONFIG, type DayMarker, type DayMarkers, type MirrorConfig } from '../../shared/mirror';
import { applyQuietMode, readSettings, saveSettings, watchSettings, type Settings } from '../settings';

export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const [settings, setSettings] = useState<Settings>(() => readSettings());
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  useEffect(() => {
    applyQuietMode(settings.quietMode);
  }, [settings.quietMode]);
  useEffect(() => watchSettings(setSettings), []);
  const update = useCallback((patch: Partial<Settings>) => {
    const next = { ...settingsRef.current, ...patch };
    settingsRef.current = next;
    setSettings(next);
    saveSettings(next);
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
  const configRef = useRef(config);
  configRef.current = config;

  useEffect(() => {
    let cancelled = false;
    void readMirror().then(
      (stored) => {
        if (cancelled) return;
        configRef.current = stored;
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
    const next = { ...configRef.current, ...patch };
    configRef.current = next;
    setConfig(next);
    if (patch.sessionGapMs !== undefined || patch.windDownMinutes !== undefined) {
      onSyncDisplay?.({ sessionGapMs: next.sessionGapMs, windDownMinutes: next.windDownMinutes });
    }
    void saveMirror(next).catch(() => undefined);
  }, [onSyncDisplay]);

  return { config, update };
}

export function useDayMarkers(): {
  markers: DayMarkers;
  toggle: (date: string, marker: DayMarker) => void;
} {
  const [markers, setMarkers] = useState<DayMarkers>({});
  const markersRef = useRef(markers);
  markersRef.current = markers;
  useEffect(() => {
    let cancelled = false;
    void readMarkers().then((stored) => {
      if (cancelled) return;
      markersRef.current = stored;
      setMarkers(stored);
    }, () => undefined);
    return () => { cancelled = true; };
  }, []);

  const toggle = useCallback((date: string, marker: DayMarker) => {
    const nextVal = markersRef.current[date] === marker ? null : marker;
    const next = { ...markersRef.current };
    if (nextVal === null) delete next[date];
    else next[date] = nextVal;
    markersRef.current = next;
    setMarkers(next);
    void saveMarker(date, nextVal).then((saved) => {
      markersRef.current = saved;
      setMarkers(saved);
    }, () => undefined);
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

const HOST_ORIGINS = [
  'https://www.youtube.com/*',
  'https://www.instagram.com/*',
  'https://www.facebook.com/*',
];

/** Firefox MV3 requires explicit user opt-in for host_permissions after install. */
export function useHostAccess(): { granted: boolean; request: () => void } {
  const [granted, setGranted] = useState(true);
  useEffect(() => {
    if (typeof chrome === 'undefined' || !chrome.permissions?.contains) return;
    let cancelled = false;
    void chrome.permissions.contains({ origins: HOST_ORIGINS }).then(
      (ok) => { if (!cancelled) setGranted(ok); },
      () => undefined,
    );
    return () => { cancelled = true; };
  }, []);
  const request = useCallback(() => {
    if (typeof chrome === 'undefined' || !chrome.permissions?.request) return;
    void chrome.permissions.request({ origins: HOST_ORIGINS }).then(
      (ok) => { if (ok) setGranted(true); },
      () => undefined,
    );
  }, []);
  return { granted, request };
}
