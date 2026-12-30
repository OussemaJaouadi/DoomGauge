// Realistic illustrative specimen data mirroring DoomGauge v3's exact Weight Canvas model.
// Every metric (fast skips <3s, breaks vs deep pulls >=15m, hops, rebounds, wind-down) follows
// the exact formulas in `src/ui/analysis/weight.ts` and `src/shared/mirror.ts`.

export interface SpecimenBar {
  kind: 'full' | 'loop' | 'skim' | 'skip';
  hop?: boolean;
}

export interface SpecimenSitting {
  id: string;
  /** Minutes since local midnight (0..1440). */
  startMin: number;
  /** Active foreground duration in seconds. */
  activeSec: number;
  /** Wall duration in seconds. */
  wallSec: number;
  platforms: string;
  hops: number;
  watchedCount: number;
  fastSkips: number;
  /** Share of active time spent settled (0..1). */
  watchedShare: number;
  mutedShare: number;
  passes: number;
  longestBlur: number;
  reboundMin?: number;
  switchBurst?: number;
  returnedSameTab?: boolean;
  endCause: 'next' | 'closed' | 'left' | 'ended';
  bars: SpecimenBar[];
}

export interface SpecimenDay {
  id: 'heavy' | 'stutter' | 'quiet';
  label: string;
  dateLabel: string;
  weekdayMedianMin: number;
  /** 24-hour ghost weekday baseline heights (0..100). */
  ghostHours: number[];
  sittings: SpecimenSitting[];
}

export const WIND_DOWN_DETENTS = [
  { value: 0, label: 'Off' },
  { value: 22 * 60, label: '22:00' },
  { value: 23 * 60, label: '23:00' },
  { value: 24 * 60, label: '00:00' },
  { value: 25 * 60, label: '01:00' },
  { value: 26 * 60, label: '02:00' },
  { value: 27 * 60, label: '03:00' },
  { value: 28 * 60, label: '04:00' },
] as const;

export type WindDownValue = (typeof WIND_DOWN_DETENTS)[number]['value'];

function makeBars(spec: Array<[SpecimenBar['kind'], number, boolean?]>): SpecimenBar[] {
  const out: SpecimenBar[] = [];
  for (const [kind, count, hop] of spec) {
    for (let i = 0; i < count; i++) {
      out.push(hop && i === 0 ? { kind, hop: true } : { kind });
    }
  }
  return out;
}

const GHOST_WEEKDAY = [
  18, 6, 0, 0, 0, 0, 0, 8, 26, 14, 6, 4, 38, 22, 10, 6, 14, 24, 18, 20, 32, 64, 88, 52,
];

export const SPECIMEN_DAYS: SpecimenDay[] = [
  {
    id: 'heavy',
    label: 'Heavy night',
    dateLabel: 'Thu 18',
    weekdayMedianMin: 34,
    ghostHours: GHOST_WEEKDAY,
    sittings: [
      {
        id: 'h-1',
        startMin: 8 * 60 + 24,
        activeSec: 252,
        wallSec: 290,
        platforms: 'Instagram',
        hops: 0,
        watchedCount: 6,
        fastSkips: 2,
        watchedShare: 0.91,
        mutedShare: 0.2,
        passes: 1,
        longestBlur: 2,
        returnedSameTab: true,
        endCause: 'left',
        bars: makeBars([['full', 3], ['skip', 1], ['skim', 2], ['skip', 1], ['full', 1]]),
      },
      {
        id: 'h-2',
        startMin: 12 * 60 + 50,
        activeSec: 518,
        wallSec: 610,
        platforms: 'YouTube',
        hops: 0,
        watchedCount: 11,
        fastSkips: 7,
        watchedShare: 0.78,
        mutedShare: 0.15,
        passes: 4,
        longestBlur: 4,
        switchBurst: 6,
        returnedSameTab: true,
        endCause: 'closed',
        bars: makeBars([['full', 4], ['skip', 3], ['skim', 3], ['loop', 1], ['skip', 4], ['full', 3]]),
      },
      {
        id: 'h-3',
        startMin: 22 * 60 + 42,
        activeSec: 1710,
        wallSec: 1920,
        platforms: 'YT → IG',
        hops: 1,
        watchedCount: 28,
        fastSkips: 19,
        watchedShare: 0.72,
        mutedShare: 0.32,
        passes: 11,
        longestBlur: 8,
        reboundMin: 6,
        switchBurst: 11,
        endCause: 'closed',
        bars: makeBars([
          ['full', 5], ['loop', 2], ['skim', 4], ['skip', 4], ['full', 4, true],
          ['skim', 5], ['skip', 7], ['full', 3], ['skip', 8], ['skim', 5],
        ]),
      },
      {
        id: 'h-4',
        startMin: 23 * 60 + 20,
        activeSec: 778,
        wallSec: 900,
        platforms: 'Instagram',
        hops: 0,
        watchedCount: 13,
        fastSkips: 12,
        watchedShare: 0.64,
        mutedShare: 0.74,
        passes: 9,
        longestBlur: 6,
        endCause: 'closed',
        bars: makeBars([['skim', 3], ['skip', 5], ['loop', 2], ['skip', 4], ['full', 4], ['skip', 3], ['skim', 4]]),
      },
    ],
  },
  {
    id: 'stutter',
    label: 'Stuttered day',
    dateLabel: 'Tue 16',
    weekdayMedianMin: 28,
    ghostHours: GHOST_WEEKDAY,
    sittings: [
      {
        id: 's-1',
        startMin: 10 * 60 + 12,
        activeSec: 195,
        wallSec: 230,
        platforms: 'YouTube',
        hops: 0,
        watchedCount: 4,
        fastSkips: 6,
        watchedShare: 0.54,
        mutedShare: 0.65,
        passes: 5,
        longestBlur: 5,
        reboundMin: 4,
        switchBurst: 14,
        endCause: 'closed',
        bars: makeBars([['skim', 2], ['skip', 4], ['full', 2], ['skip', 2]]),
      },
      {
        id: 's-2',
        startMin: 10 * 60 + 20,
        activeSec: 248,
        wallSec: 270,
        platforms: 'YT → IG',
        hops: 1,
        watchedCount: 5,
        fastSkips: 9,
        watchedShare: 0.48,
        mutedShare: 0.82,
        passes: 8,
        longestBlur: 7,
        reboundMin: 7,
        switchBurst: 9,
        endCause: 'closed',
        bars: makeBars([['skip', 4], ['skim', 2], ['skip', 5, true], ['full', 3]]),
      },
      {
        id: 's-3',
        startMin: 10 * 60 + 32,
        activeSec: 164,
        wallSec: 190,
        platforms: 'Instagram',
        hops: 0,
        watchedCount: 3,
        fastSkips: 5,
        watchedShare: 0.58,
        mutedShare: 0.9,
        passes: 4,
        longestBlur: 4,
        returnedSameTab: true,
        endCause: 'left',
        bars: makeBars([['skip', 3], ['full', 2], ['skip', 2], ['skim', 1]]),
      },
      {
        id: 's-4',
        startMin: 16 * 60 + 40,
        activeSec: 342,
        wallSec: 410,
        platforms: 'YouTube',
        hops: 0,
        watchedCount: 8,
        fastSkips: 3,
        watchedShare: 0.86,
        mutedShare: 0.12,
        passes: 2,
        longestBlur: 2,
        returnedSameTab: true,
        endCause: 'left',
        bars: makeBars([['full', 5], ['skip', 2], ['loop', 1], ['skim', 2], ['skip', 1]]),
      },
      {
        id: 's-5',
        startMin: 23 * 60 + 48,
        activeSec: 231,
        wallSec: 280,
        platforms: 'Instagram',
        hops: 0,
        watchedCount: 5,
        fastSkips: 4,
        watchedShare: 0.74,
        mutedShare: 0.55,
        passes: 3,
        longestBlur: 3,
        endCause: 'closed',
        bars: makeBars([['skim', 2], ['full', 3], ['skip', 4]]),
      },
    ],
  },
  {
    id: 'quiet',
    label: 'Quiet / headache day',
    dateLabel: 'Sun 14',
    weekdayMedianMin: 41,
    ghostHours: GHOST_WEEKDAY,
    sittings: [
      {
        id: 'q-1',
        startMin: 14 * 60 + 18,
        activeSec: 372,
        wallSec: 440,
        platforms: 'YouTube',
        hops: 0,
        watchedCount: 7,
        fastSkips: 1,
        watchedShare: 0.96,
        mutedShare: 0.94,
        passes: 0,
        longestBlur: 1,
        returnedSameTab: true,
        endCause: 'left',
        bars: makeBars([['full', 3], ['loop', 2], ['skim', 2], ['skip', 1]]),
      },
    ],
  },
];

export function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m > 0) return `${m}m ${String(rem).padStart(2, '0')}s`;
  return `${rem}s`;
}

export function formatMinClock(min: number): string {
  const wrapped = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(wrapped / 60)).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`;
}

export const REAL_MANIFEST_JSON = `{
  "manifest_version": 3,
  "name": "DoomGauge",
  "version": "1.0.1",
  "icons": {
    "16": "icons/icon-16.png",
    "48": "icons/icon-48.png",
    "128": "icons/icon-128.png"
  },
  "permissions": ["alarms"],
  "host_permissions": [
    "https://www.youtube.com/*",
    "https://www.instagram.com/*",
    "https://www.facebook.com/*",
    "https://www.tiktok.com/*"
  ],
  "commands": {
    "open-app": {
      "suggested_key": {
        "default": "Alt+Shift+D"
      },
      "description": "Open DoomGauge"
    }
  },
  "background": {
    "service_worker": "background.js"
  },
  "action": {
    "default_title": "DoomGauge",
    "default_popup": "popup.html"
  },
  "content_scripts": [
    {
      "matches": ["https://www.facebook.com/*"],
      "run_at": "document_idle",
      "js": ["content-scripts/facebook.js"]
    },
    {
      "matches": ["https://www.instagram.com/*"],
      "run_at": "document_idle",
      "js": ["content-scripts/instagram.js"]
    },
    {
      "matches": ["https://www.tiktok.com/*"],
      "run_at": "document_idle",
      "js": ["content-scripts/tiktok.js"]
    },
    {
      "matches": ["https://www.youtube.com/*"],
      "run_at": "document_idle",
      "js": ["content-scripts/youtube.js"]
    }
  ]
}`;

export const SAMPLE_PATTERN_BRIEF = `---
generated: 2026-10-18
window: 2026-10-05..2026-10-18
active_days: 13
total_min: 448
avg_active_day_min: 34
deep_pulls: 7
short_breaks: 31
fast_skip_share_under_3s: 36%
rebounds_5m: 5
rebounds_15m: 14
muted_share: 42%
wind_down_cutoff: "00:00"
---

# DoomGauge Pattern Brief (2026-10-05 to 2026-10-18)

> Guardrails: describe factual patterns vs. baseline only.
> Do not score, diagnose, praise, or moralize.

## Summary
- Sitting shape: 31 breaks (<15m) · 7 deep pulls (58% of time) · personal p75: 14m 20s
- Reel texture: 312 settled (38 looped) · 174 fast skips (<3s) · 9 mid-sitting app hops
- Stutters & focus: 14 rebounds ≤15m (5 ≤5m, 8 after closing tab)
- Witnessed quiet gaps: browser open during 64% of 22 quiet stretches`;
