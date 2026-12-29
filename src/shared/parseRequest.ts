// Request & row parsers for extension IPC messages.

import { EXIT_MODES, isDayMarker, parseMirrorConfig, type ExitMode } from './mirror';
import { isDateKey } from './time';
import { isPlatform, type DayRollup } from './visit';
import type {
  MarkersSetRequest,
  MirrorLeaveRequest,
  MirrorSetRequest,
  QueryRequest,
  UptimeQueryRequest,
  UptimeWindow,
  VisitsDeleteRequest,
  VisitsQueryRequest,
} from './messages';

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_DELETE_IDS = 1_000;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isCount(value: unknown, max: number): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= max;
}

export function messageType(message: unknown): string | undefined {
  return isRecord(message) && typeof message.type === 'string' ? message.type : undefined;
}

function parseDateRange(message: unknown, type: string): { fromDate: string; toDate: string } | undefined {
  if (!isRecord(message) || message.type !== type) return undefined;
  const { fromDate, toDate } = message;
  return isDateKey(fromDate) && isDateKey(toDate) && fromDate <= toDate ? { fromDate, toDate } : undefined;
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
  if (!isRecord(message) || message.type !== 'mirror:set') return undefined;
  const config = parseMirrorConfig(message.config);
  return config ? { type: 'mirror:set', config } : undefined;
}

export function parseMirrorLeaveRequest(message: unknown): MirrorLeaveRequest | undefined {
  if (!isRecord(message) || message.type !== 'mirror:leave') return undefined;
  if (!(EXIT_MODES as readonly unknown[]).includes(message.exitMode)) return undefined;
  return { type: 'mirror:leave', exitMode: message.exitMode as ExitMode };
}

export function parseMarkersSetRequest(message: unknown): MarkersSetRequest | undefined {
  if (!isRecord(message) || message.type !== 'markers:set') return undefined;
  const { date, marker } = message;
  if (!isDateKey(date)) return undefined;
  if (marker !== null && !isDayMarker(marker)) return undefined;
  return { type: 'markers:set', date, marker };
}

export function parseVisitsDeleteRequest(message: unknown): VisitsDeleteRequest | undefined {
  if (!isRecord(message) || message.type !== 'visits:delete' || !Array.isArray(message.ids)) return undefined;
  if (message.ids.length === 0 || message.ids.length > MAX_DELETE_IDS) return undefined;
  const ids: string[] = [];
  for (const id of message.ids) {
    if (typeof id !== 'string' || !UUID.test(id)) return undefined;
    ids.push(id.toLowerCase());
  }
  return { type: 'visits:delete', ids };
}

export function isUptimeWindow(value: unknown): value is UptimeWindow {
  return isRecord(value) && isCount(value.from, Number.MAX_SAFE_INTEGER) && isCount(value.to, Number.MAX_SAFE_INTEGER) && (value.to as number) >= (value.from as number);
}

export function parseVisitsQueryRequest(message: unknown): VisitsQueryRequest | undefined {
  if (!isRecord(message) || message.type !== 'visits:query') return undefined;
  const request: VisitsQueryRequest = { type: 'visits:query' };
  const { fromDate, toDate, after } = message;
  if (fromDate !== undefined || toDate !== undefined) {
    if (!isDateKey(fromDate) || !isDateKey(toDate) || fromDate > toDate) return undefined;
    request.fromDate = fromDate;
    request.toDate = toDate;
  }
  if (after !== undefined) {
    if (!isRecord(after)) return undefined;
    const { startedAt, id } = after;
    if (!isCount(startedAt, Number.MAX_SAFE_INTEGER) || typeof id !== 'string' || !UUID.test(id)) return undefined;
    request.after = { startedAt, id: id.toLowerCase() };
  }
  return request;
}

export function isDayRollup(value: unknown): value is DayRollup {
  if (!isRecord(value) || !isDateKey(value.date) || !isPlatform(value.platform)) return false;
  const counts = [value.visits, value.completed, value.quickSkips, value.activeMs];
  if (!counts.every((count) => isCount(count, Number.MAX_SAFE_INTEGER))) return false;
  const hours = value.hourMs;
  return Array.isArray(hours) && hours.length === 24 && hours.every((ms) => isCount(ms, Number.MAX_SAFE_INTEGER));
}
