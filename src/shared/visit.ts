// The one record for a viewed reel, plus the shapes derived from it.
// Everything that crosses the collector → background → UI boundary is defined here.

export const PLATFORMS = ['youtube', 'instagram', 'facebook', 'tiktok'] as const;
export type Platform = (typeof PLATFORMS)[number];

export const VISIT_STATUSES = ['open', 'completed', 'interrupted'] as const;
export type VisitStatus = (typeof VISIT_STATUSES)[number];

/** A completed visit shorter than this counts as a quick skip. */
export const QUICK_SKIP_MS = 3000;

/** How the session's first page was reached, from the referrer host category only (R20). */
export const ENTRY_ROUTES = ['feed', 'link', 'external'] as const;
export type EntryRoute = (typeof ENTRY_ROUTES)[number];
/** Why a completed visit ended (R20). */
export const END_CAUSES = ['next', 'ended', 'closed', 'left'] as const;
export type EndCause = (typeof END_CAUSES)[number];
export const MAX_PASSES = 10_000;
export const MAX_LOOPS = 1_000;
export const MAX_SEEKS = 1_000;
export const MAX_SWITCH_BURST = 500;
export const MAX_RATE = 16;
export const MIN_RATE = 0.25;

/** Integer millisecond offsets from `Visit.startedAt`, measured on the monotonic clock. */
export interface ActiveSpan {
  from: number;
  to: number;
}

/** One viewing of one reel. Produced by the collector, validated and stored by the background. */
export interface Visit {
  id: string;
  platform: Platform;
  /** Route id only, e.g. the `abc123` in `/shorts/abc123`. */
  reelId?: string;
  /** Integer epoch ms, read from `Date.now()` exactly once when the visit begins. */
  startedAt: number;
  /** Integer ms since `startedAt` at the last sample. */
  endedOffset: number;
  /** Always exactly `sum(spans[i].to - spans[i].from)`. */
  activeMs: number;
  /** Sorted, non-overlapping, every `to <= endedOffset`. */
  spans: ActiveSpan[];
  /** Integer ms, last known media duration. */
  videoMs?: number;
  /** Starts at 1 and increases by one per snapshot. */
  revision: number;
  status: VisitStatus;
  /** Reels that became the route without playing since the previous visit (R20). */
  passes?: number;
  /** The route id equals the reel of the visit before the previous one: a scroll back. */
  back?: boolean;
  /** Set on the first visit of a sitting when the referrer/SPA route category is known. */
  entry?: EntryRoute;
  /** Set when the visit completes. */
  endCause?: EndCause;
  /** Highest playback rate seen while counting. */
  rate?: number;
  /** Active ms while the video was muted (or volume === 0); never above `activeMs`. */
  mutedMs?: number;
  /** Detected playback wrap-arounds on the active video element (v3). */
  loops?: number;
  /** Manual seeking events on the active video element (v3). */
  seeks?: number;
  /** Opaque non-reel tab activations in the 2 min before this sitting began; zero URLs (v3). */
  switchBurst?: number;
  /** Whether focus returned to the originating non-reel tab after this sitting ended; zero URLs (v3). */
  returnedSameTab?: boolean;
}

/** Background-only envelope. Never leaves the service worker. */
export interface StoredVisit extends Visit {
  tabId: number;
  documentId: string;
  /** Background `Date.now()` when the latest accepted revision arrived. */
  receivedAt: number;
}

/** The only shape the UI reads. One row per local date and platform. */
export interface DayRollup {
  /** Local `YYYY-MM-DD`. */
  date: string;
  platform: Platform;
  /** Visits counted at their start. */
  visits: number;
  completed: number;
  quickSkips: number;
  /** Active ms whose spans fall on this local date. */
  activeMs: number;
  /** 24 buckets of active ms by local hour. */
  hourMs: number[];
}

export interface ActivityData {
  days: DayRollup[];
  /** Snapshots dropped by collectors since the background last started. */
  savingIssues: number;
  readAt: number;
}

export function isQuickSkip(visit: Pick<Visit, 'status' | 'activeMs'>): boolean {
  return visit.status === 'completed' && visit.activeMs < QUICK_SKIP_MS;
}

export function spanTotal(spans: readonly ActiveSpan[]): number {
  let total = 0;
  for (const span of spans) {
    total += span.to - span.from;
  }
  return total;
}

export function emptyRollup(date: string, platform: Platform): DayRollup {
  return {
    date,
    platform,
    visits: 0,
    completed: 0,
    quickSkips: 0,
    activeMs: 0,
    hourMs: new Array<number>(24).fill(0),
  };
}

export function isPlatform(value: unknown): value is Platform {
  return typeof value === 'string' && (PLATFORMS as readonly string[]).includes(value);
}

export type PlatformValues = Record<Platform, number>;

export function zeroValues(): PlatformValues {
  return { youtube: 0, instagram: 0, facebook: 0, tiktok: 0 };
}
