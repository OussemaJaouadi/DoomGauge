// Messages between collector, background and pages, and the validation of page requests.
// Visit payload validation lives in `parseVisit.ts`. Parsing copies known fields into new
// objects; unknown fields never reach storage.

import { parseMirrorConfig, type MirrorConfig } from './mirror';
import { isDateKey, type DateRange } from './time';
import { isPlatform, type ActivityData, type DayRollup, type Visit } from './visit';

// Bounds that define the save contract.
export const MAX_VISIT_AGE_MS = 36 * 3_600_000;
export const MAX_FUTURE_MS = 60_000;
export const MAX_SPANS = 2000;
export const MAX_VIDEO_MS = 86_400_000;
export const MAX_DROPPED = 10_000;
// Bounds that define the read contract.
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

/** Permanent failures mean the same payload will never be accepted; retrying is pointless. */
export function isPermanent(code: FailureCode): boolean {
  return PERMANENT.has(code);
}

export interface SaveRequest { type: 'visit:save'; visit: Visit; droppedSinceAck: number; }
export interface FocusRequest { type: 'focus:check'; }
export interface QueryRequest { type: 'activity:query'; fromDate: string; toDate: string; }
/** Position in the `(startedAt, id)` order; the next page starts strictly after it. */
export interface VisitCursor { startedAt: number; id: string; }
export interface VisitsQueryRequest { type: 'visits:query'; after?: VisitCursor; fromDate?: string; toDate?: string; }
export interface UptimeQueryRequest { type: 'uptime:query'; fromDate: string; toDate: string; }
export interface MirrorGetRequest { type: 'mirror:get'; }
export interface MirrorSetRequest { type: 'mirror:set'; config: MirrorConfig; }
export type Request = SaveRequest | FocusRequest | QueryRequest | VisitsQueryRequest | UptimeQueryRequest | MirrorGetRequest | MirrorSetRequest;

/** A stretch during which the worker was alive (R21). */
export interface UptimeWindow { from: number; to: number; }

export interface SaveAck { ok: true; focused: boolean; revision: number; }
export interface FocusAck { ok: true; focused: boolean; }
export interface QueryResult { ok: true; days: DayRollup[]; savingIssues: number; readAt: number; }
export interface VisitsPage { ok: true; visits: Visit[]; }
export interface Failure { ok: false; code: FailureCode; message?: string; }
export interface UptimeResult { ok: true; windows: UptimeWindow[]; }
export interface MirrorResult { ok: true; config: MirrorConfig; }
export type Response = SaveAck | FocusAck | QueryResult | VisitsPage | UptimeResult | MirrorResult | Failure;

export interface ActivityChanged {
  type: 'activity:changed';
  dates: string[];
}

/** Shared contract enforced on both `#activity` adapters (`live` and `fixtures`). */
export interface ActivitySource {
  readActivity(range: DateRange): Promise<ActivityData>;
  readAllVisits(): Promise<Visit[]>;
  readVisits(range: DateRange): Promise<Visit[]>;
  readUptime(range: DateRange): Promise<UptimeWindow[]>;
  readMirror(): Promise<MirrorConfig>;
  saveMirror(config: MirrorConfig): Promise<MirrorConfig>;
  onActivityChanged(listener: (dates: string[]) => void): () => void;
}

export function isResponse(value: unknown): value is Response {
  return typeof value === 'object' && value !== null && typeof (value as { ok?: unknown }).ok === 'boolean';
}

export function failure(code: FailureCode, message?: string): Failure {
  return message === undefined ? { ok: false, code } : { ok: false, code, message };
}

export function messageType(message: unknown): string | undefined {
  if (!isRecord(message) || typeof message.type !== 'string') {
    return undefined;
  }
  return message.type;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isCount(value: unknown, max: number): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= max;
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseDateRange(message: unknown, type: string): { fromDate: string; toDate: string } | undefined {
  if (!isRecord(message) || message.type !== type) {
    return undefined;
  }
  const { fromDate, toDate } = message;
  if (!isDateKey(fromDate) || !isDateKey(toDate) || fromDate > toDate) {
    return undefined;
  }
  return { fromDate, toDate };
}

export function parseQueryRequest(message: unknown): QueryRequest | undefined {
  const range = parseDateRange(message, 'activity:query');
  return range ? { type: 'activity:query', ...range } : undefined;
}

export function parseUptimeQueryRequest(message: unknown): UptimeQueryRequest | undefined {
  const range = parseDateRange(message, 'uptime:query');
  return range ? { type: 'uptime:query', ...range } : undefined;
}

export function parseMirrorSetRequest(message: unknown): MirrorSetRequest | undefined {
  if (!isRecord(message) || message.type !== 'mirror:set') {
    return undefined;
  }
  const config = parseMirrorConfig(message.config);
  return config ? { type: 'mirror:set', config } : undefined;
}

export function isUptimeWindow(value: unknown): value is UptimeWindow {
  return isRecord(value) && isCount(value.from, Number.MAX_SAFE_INTEGER) && isCount(value.to, Number.MAX_SAFE_INTEGER) && (value.to as number) >= (value.from as number);
}

export function parseVisitsQueryRequest(message: unknown): VisitsQueryRequest | undefined {
  if (!isRecord(message) || message.type !== 'visits:query') {
    return undefined;
  }
  const request: VisitsQueryRequest = { type: 'visits:query' };
  const { fromDate, toDate, after } = message;
  if (fromDate !== undefined || toDate !== undefined) {
    if (!isDateKey(fromDate) || !isDateKey(toDate) || fromDate > toDate) {
      return undefined;
    }
    request.fromDate = fromDate;
    request.toDate = toDate;
  }
  if (after !== undefined) {
    if (!isRecord(after)) {
      return undefined;
    }
    const { startedAt, id } = after;
    if (!isCount(startedAt, Number.MAX_SAFE_INTEGER) || typeof id !== 'string' || !UUID.test(id)) {
      return undefined;
    }
    request.after = { startedAt, id: id.toLowerCase() };
  }
  return request;
}

/** Lenient row check for data coming back to the UI: a bad row is skipped, not fatal. */
export function isDayRollup(value: unknown): value is DayRollup {
  if (!isRecord(value) || !isDateKey(value.date) || !isPlatform(value.platform)) {
    return false;
  }
  const counts = [value.visits, value.completed, value.quickSkips, value.activeMs];
  if (!counts.every((count) => isCount(count, Number.MAX_SAFE_INTEGER))) {
    return false;
  }
  const hours = value.hourMs;
  return Array.isArray(hours) && hours.length === 24
    && hours.every((ms) => isCount(ms, Number.MAX_SAFE_INTEGER));
}
