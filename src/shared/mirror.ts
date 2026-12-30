// Shared contract for domain thresholds, the opt-in Reel Mirror, and optional day markers.
// Persisted in IndexedDB `meta` so extension pages, worker, and collectors share one source of truth.

import { isDateKey, localMidnight } from './time';
import { PLATFORMS, type Platform } from './visit';

/** Continuous sitting length that marks a deep pull rather than a short break. */
export const DEEP_PULL_MS = 15 * 60_000;
/** Gap window within which returning to reels counts as a quick rebound. */
export const REBOUND_MS = 15 * 60_000;
/** Early-morning boundary for unwrapped sleep-edge calculations (05:00 local). */
export const EARLY_MORNING_CUTOFF_MIN = 5 * 60;

export const SESSION_GAPS_MS = [60_000, 180_000, 300_000] as const;
export type SessionGapMs = (typeof SESSION_GAPS_MS)[number];

export const MIRROR_MODES = ['off', 'doorway', 'counter', 'edge'] as const;
export type MirrorMode = (typeof MIRROR_MODES)[number];

export const EXIT_MODES = ['previous-tab', 'close-tab', 'blank'] as const;
export type ExitMode = (typeof EXIT_MODES)[number];

export const AIRLOCK_MINUTES = [0, 15, 20, 30] as const;
export type AirlockMinutes = (typeof AIRLOCK_MINUTES)[number];

/** 0 = Off; 22:00..04:00 (24*60..28*60) to support delayed sleep phases cleanly. */
export const WIND_DOWN_MINUTES = [
  0, 22 * 60, 22 * 60 + 30, 23 * 60, 23 * 60 + 30, 24 * 60, 25 * 60, 26 * 60, 27 * 60, 28 * 60,
] as const;
export type WindDownMinutes = (typeof WIND_DOWN_MINUTES)[number];

export const DAY_MARKERS = ['headache', 'low-energy', 'travel', 'deadline'] as const;
export type DayMarker = (typeof DAY_MARKERS)[number];
export type DayMarkers = Record<string, DayMarker>;
export type TrackedPlatforms = Record<Platform, boolean>;

export const DEFAULT_TRACKED_PLATFORMS: TrackedPlatforms = {
  youtube: true,
  instagram: true,
  facebook: true,
  tiktok: true,
};

export interface MirrorConfig {
  mode: MirrorMode;
  airlockMinutes: AirlockMinutes;
  airlockAtWindDown: boolean;
  windDownMinutes: WindDownMinutes;
  sessionGapMs: SessionGapMs;
  exitMode: ExitMode;
  toolbarCue: boolean;
  platforms: TrackedPlatforms;
}

export const DEFAULT_MIRROR_CONFIG: MirrorConfig = {
  mode: 'off',
  airlockMinutes: 0,
  airlockAtWindDown: false,
  windDownMinutes: 23 * 60,
  sessionGapMs: 180_000,
  exitMode: 'previous-tab',
  toolbarCue: false,
  platforms: { ...DEFAULT_TRACKED_PLATFORMS },
};

function parseTrackedPlatforms(value: unknown): TrackedPlatforms | undefined {
  if (value === undefined) return { ...DEFAULT_TRACKED_PLATFORMS };
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const out = { ...DEFAULT_TRACKED_PLATFORMS };
  for (const p of PLATFORMS) {
    if (raw[p] !== undefined) {
      if (typeof raw[p] !== 'boolean') return undefined;
      out[p] = raw[p];
    }
  }
  return out;
}

export function parseMirrorConfig(value: unknown): MirrorConfig | undefined {
  if (typeof value !== 'object' || value === null) {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  const { airlockMinutes, airlockAtWindDown, windDownMinutes } = record;
  if (typeof airlockAtWindDown !== 'boolean') {
    return undefined;
  }
  if (!(AIRLOCK_MINUTES as readonly unknown[]).includes(airlockMinutes)) {
    return undefined;
  }
  if (!(WIND_DOWN_MINUTES as readonly unknown[]).includes(windDownMinutes)) {
    return undefined;
  }

  // Upgrade legacy v2 `{ pill: boolean }` smoothly to `mode`.
  let mode: MirrorMode;
  if (record.mode !== undefined) {
    if (!(MIRROR_MODES as readonly unknown[]).includes(record.mode)) {
      return undefined;
    }
    mode = record.mode as MirrorMode;
  } else if (typeof record.pill === 'boolean') {
    mode = record.pill ? 'counter' : 'off';
  } else {
    return undefined;
  }

  const rawGap = record.sessionGapMs;
  const sessionGapMs: SessionGapMs = rawGap === undefined
    ? DEFAULT_MIRROR_CONFIG.sessionGapMs
    : (SESSION_GAPS_MS as readonly unknown[]).includes(rawGap)
      ? (rawGap as SessionGapMs)
      : (undefined as unknown as SessionGapMs);
  if (sessionGapMs === undefined) {
    return undefined;
  }

  const rawExit = record.exitMode;
  const exitMode: ExitMode = rawExit === undefined
    ? DEFAULT_MIRROR_CONFIG.exitMode
    : (EXIT_MODES as readonly unknown[]).includes(rawExit)
      ? (rawExit as ExitMode)
      : (undefined as unknown as ExitMode);
  if (exitMode === undefined) {
    return undefined;
  }

  const rawToolbar = record.toolbarCue;
  if (rawToolbar !== undefined && typeof rawToolbar !== 'boolean') return undefined;
  const platforms = parseTrackedPlatforms(record.platforms);
  if (!platforms) return undefined;

  return {
    mode,
    airlockMinutes: airlockMinutes as AirlockMinutes,
    airlockAtWindDown,
    windDownMinutes: windDownMinutes as WindDownMinutes,
    sessionGapMs,
    exitMode,
    toolbarCue: rawToolbar ?? DEFAULT_MIRROR_CONFIG.toolbarCue,
    platforms,
  };
}

export function isDayMarker(value: unknown): value is DayMarker {
  return typeof value === 'string' && (DAY_MARKERS as readonly string[]).includes(value);
}

export function parseDayMarkers(value: unknown): DayMarkers {
  if (typeof value !== 'object' || value === null) {
    return {};
  }
  const out: DayMarkers = {};
  for (const [date, marker] of Object.entries(value as Record<string, unknown>)) {
    if (isDateKey(date) && isDayMarker(marker)) {
      out[date] = marker;
    }
  }
  return out;
}

/** True when `nowMs` falls in the active late-night window `[windDownMinutes, 05:00)`. */
export function isPastWindDown(nowMs: number, windDownMinutes: number): boolean {
  if (windDownMinutes <= 0) {
    return false;
  }
  const date = new Date(nowMs);
  const mins = date.getHours() * 60 + date.getMinutes();
  if (windDownMinutes >= 24 * 60) {
    const afterMidnight = windDownMinutes - 24 * 60;
    return mins >= afterMidnight && mins < EARLY_MORNING_CUTOFF_MIN;
  }
  return mins >= windDownMinutes || mins < EARLY_MORNING_CUTOFF_MIN;
}

/** Local wall-clock timestamp for `date` plus `minutes` (DST-safe across spring/fall transitions). */
export function localClockMs(date: string, minutes: number): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y!, m! - 1, d!, Math.floor(minutes / 60), minutes % 60, 0, 0).getTime();
}

/** Whole minutes past `windDownMinutes` for a timestamp `ts` on `date`, or 0 when off/before cutoff. */
export function minutesPastWindDown(date: string, ts: number, windDownMinutes: number): number {
  if (windDownMinutes <= 0) {
    return 0;
  }
  const midnight = localMidnight(date).getTime();
  const cutoff = localClockMs(date, windDownMinutes);
  if (ts > cutoff) {
    return Math.max(1, Math.round((ts - cutoff) / 60_000));
  }
  const earlyEnd = localClockMs(date, EARLY_MORNING_CUTOFF_MIN);
  if (ts >= midnight && ts < earlyEnd) {
    if (windDownMinutes >= 24 * 60) {
      const earlyStart = localClockMs(date, windDownMinutes - 24 * 60);
      return ts > earlyStart ? Math.max(1, Math.round((ts - earlyStart) / 60_000)) : 0;
    }
    const mins = (ts - midnight) / 60_000;
    return Math.max(1, Math.round(mins + (24 * 60 - windDownMinutes)));
  }
  return 0;
}

/** Formats a wind-down cutoff value (`0` -> `'Off'`, `25*60` -> `'01:00'`). */
export function formatWindDownLabel(windDownMinutes: number): string {
  if (windDownMinutes <= 0) {
    return 'Off';
  }
  const wrapped = windDownMinutes % (24 * 60);
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
