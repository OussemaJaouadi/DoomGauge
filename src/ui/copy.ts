// Active UI copy for DoomGauge — The Weight Canvas v3.
// Plain, factual language only; zero praise, guilt, scores, or diagnosis.

import type { DayMarker } from '../shared/mirror';
import type { Platform } from '../shared/visit';
import type { VisitClass } from './analysis/classify';
import type { RangeKind } from './summarize';
import type { ThemePreference } from './theme';

export const copy = {
  appName: 'DoomGauge',
  today: 'Today',
  openApp: 'Open app',
  allSittings: 'All sittings →',
  pageGroup: 'Pages',
  previous: 'Previous day',
  next: 'Next day',
  loading: 'Loading local activity…',
  retry: 'Retry',
  unknown: 'unknown',
  noPlayback: 'No reel playback recorded.',
  selectSittingHint: 'Click a block to inspect it.',
  emptyToday: 'No reel playback recorded.',
  emptyHint: 'Plays on YouTube Shorts, Instagram Reels, Facebook Reels, and TikTok appear here.',
  errorTitle: 'Could not read local data',
  errorHint: 'Check that the extension background worker is active and retry.',
  savingIssuesTitle: 'Some snapshots were dropped',
  savingIssues: (count: number) => `${count} ${count === 1 ? 'snapshot' : 'snapshots'} could not be saved since the browser started.`,
  exportFailed: 'Export failed',

  review: {
    meanLine: 'mean',
  },

  platforms: {
    youtube: 'YouTube',
    instagram: 'Instagram',
    facebook: 'Facebook',
    tiktok: 'TikTok',
  } satisfies Record<Platform, string>,

  ranges: {
    day: 'Today',
    '7d': '7 days',
    '30d': '30 days',
    '90d': '90 days',
  } satisfies Record<RangeKind, string>,

  theme: {
    system: 'System',
    dark: 'Dark',
    light: 'Light',
  } satisfies Record<ThemePreference, string>,

  classes: {
    open: 'open',
    interrupted: 'interrupted',
    skip: 'skip (<3s)',
    skim: 'skim',
    full: 'full',
    loop: 'loop',
  } satisfies Record<VisitClass, string>,

  ribbonModes: {
    weight: 'Weight',
    clock: '24h Clock',
  },

  dayMarkers: {
    headache: 'headache',
    'low-energy': 'low energy',
    travel: 'travel',
    deadline: 'deadline',
  } satisfies Record<DayMarker, string>,
} as const;
