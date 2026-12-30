// Messages between collector, background and pages, plus the shared `#activity` contract.
// Parsers live in `parseRequest.ts` and `parseVisit.ts`.

import type { DayMarker, DayMarkers, ExitMode, MirrorConfig } from './mirror';
import type { DateRange } from './time';
import type { ActivityData, DayRollup, Platform, Visit } from './visit';

// Bounds that define the save and read contracts.
export const MAX_VISIT_AGE_MS = 36 * 3_600_000;
export const MAX_FUTURE_MS = 60_000;
export const MAX_SPANS = 2000;
export const MAX_VIDEO_MS = 86_400_000;
export const MAX_DROPPED = 10_000;
export const MAX_IMPORT_VISITS = 50_000;
export const MAX_QUERY_DAYS = 400;
export const VISITS_PAGE_SIZE = 2000;

export type FailureCode =
  | 'invalid-request'
  | 'ownership-mismatch'
  | 'final-visit'
  | 'rate-limited'
  | 'storage-failed'
  | 'timeout'
  | 'background-unavailable';

const PERMANENT: ReadonlySet<FailureCode> = new Set(['invalid-request', 'ownership-mismatch', 'final-visit']);

export function isPermanent(code: FailureCode): boolean {
  return PERMANENT.has(code);
}

/** Unified cross-platform sitting state computed by the service worker and piggybacked on ACKs. */
export interface LiveSittingSnapshot {
  sittingId: number;
  activeMs: number;
  reels: number;
  fastSkips: number;
  fastSkipStreak: number;
  hops: number;
  platforms: Platform[];
  reboundMs?: number;
  switchBurst?: number;
}

export interface StoreStats {
  totalVisits: number;
  recordedDays: number;
  oldestDate?: string;
  newestDate?: string;
  lastExportedAt?: number;
}

export interface ImportSummary { added: number; updated: number; skipped: number; }
export interface UptimeWindow { from: number; to: number; }
export interface VisitCursor { startedAt: number; id: string; }

export interface SaveRequest { type: 'visit:save'; visit: Visit; droppedSinceAck: number; }
export interface FocusRequest { type: 'focus:check'; }
export interface QueryRequest { type: 'activity:query'; fromDate: string; toDate: string; }
export interface VisitsQueryRequest { type: 'visits:query'; after?: VisitCursor; fromDate?: string; toDate?: string; }
export interface UptimeQueryRequest { type: 'uptime:query'; fromDate: string; toDate: string; }
export interface MirrorGetRequest { type: 'mirror:get'; }
export interface MirrorSetRequest { type: 'mirror:set'; config: MirrorConfig; }
export interface MirrorLeaveRequest { type: 'mirror:leave'; exitMode: ExitMode; }
export interface MarkersGetRequest { type: 'markers:get'; }
export interface MarkersSetRequest { type: 'markers:set'; date: string; marker: DayMarker | null; }
export interface VisitsImportRequest { type: 'visits:import'; visits: unknown[]; }
export interface VisitsDeleteRequest { type: 'visits:delete'; ids: string[]; }
export interface StoreStatsRequest { type: 'store:stats'; }
export interface MarkExportedRequest { type: 'store:markExported'; }

export type Request =
  | SaveRequest | FocusRequest | QueryRequest | VisitsQueryRequest | UptimeQueryRequest
  | MirrorGetRequest | MirrorSetRequest | MirrorLeaveRequest
  | MarkersGetRequest | MarkersSetRequest
  | VisitsImportRequest | VisitsDeleteRequest | StoreStatsRequest | MarkExportedRequest;

export interface SaveAck { ok: true; focused: boolean; revision: number; sitting?: LiveSittingSnapshot; tracked?: boolean; }
export interface FocusAck { ok: true; focused: boolean; sitting?: LiveSittingSnapshot; tracked?: boolean; }
export interface QueryResult { ok: true; days: DayRollup[]; savingIssues: number; readAt: number; }
export interface VisitsPage { ok: true; visits: Visit[]; savingIssues?: number; }
export interface Failure { ok: false; code: FailureCode; message?: string; }
export interface UptimeResult { ok: true; windows: UptimeWindow[]; }
export interface MirrorResult { ok: true; config: MirrorConfig; }
export interface LeaveResult { ok: true; action: ExitMode | 'fallback-blank'; }
export interface MarkersResult { ok: true; markers: DayMarkers; }
export interface ImportResult { ok: true; summary: ImportSummary; }
export interface DeleteResult { ok: true; deleted: number; }
export interface StoreStatsResult { ok: true; stats: StoreStats; }

export type Response =
  | SaveAck | FocusAck | QueryResult | VisitsPage | UptimeResult
  | MirrorResult | LeaveResult | MarkersResult | ImportResult | DeleteResult | StoreStatsResult | Failure;

export interface ActivityChanged { type: 'activity:changed'; dates: string[]; }
export interface MirrorChanged { type: 'mirror:changed'; config: MirrorConfig; }

/** Shared contract enforced on both `#activity` adapters (`live` and `fixtures`). */
export interface ActivitySource {
  readActivity(range: DateRange): Promise<ActivityData>;
  readAllVisits(): Promise<Visit[]>;
  readVisits(range: DateRange): Promise<Visit[]>;
  readUptime(range: DateRange): Promise<UptimeWindow[]>;
  readMirror(): Promise<MirrorConfig>;
  saveMirror(config: MirrorConfig): Promise<MirrorConfig>;
  readMarkers(): Promise<DayMarkers>;
  saveMarker(date: string, marker: DayMarker | null): Promise<DayMarkers>;
  importVisits(visits: unknown[]): Promise<ImportSummary>;
  deleteVisits(ids: string[]): Promise<number>;
  readStoreStats(): Promise<StoreStats>;
  markExported(): Promise<StoreStats>;
  onActivityChanged(listener: (dates: string[]) => void): () => void;
}

export function isResponse(value: unknown): value is Response {
  return typeof value === 'object' && value !== null && typeof (value as { ok?: unknown }).ok === 'boolean';
}

export function failure(code: FailureCode, message?: string): Failure {
  return message === undefined ? { ok: false, code } : { ok: false, code, message };
}
