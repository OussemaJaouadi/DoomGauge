// Reads and writes local activity, config, markers, and backups via the background worker.
// Selected by the `#activity` alias in live builds; `activitySource.fixtures.ts` has matching exports.

import {
  VISITS_PAGE_SIZE,
  failure,
  isPermanent,
  isResponse,
  type ActivitySource,
  type FailureCode,
  type ImportSummary,
  type Response,
  type StoreStats,
  type UptimeWindow,
  type VisitCursor,
} from '../shared/messages';
import { isDayRollup, isUptimeWindow, messageType } from '../shared/parseRequest';
import {
  DEFAULT_MIRROR_CONFIG,
  parseDayMarkers,
  parseMirrorConfig,
  type DayMarker,
  type DayMarkers,
  type MirrorConfig,
} from '../shared/mirror';
import { isDateKey, type DateRange } from '../shared/time';
import type { ActivityData, Visit } from '../shared/visit';

const RETRY_DELAYS_MS = [200, 500, 1000];

export class ActivityReadError extends Error {
  constructor(readonly code: FailureCode, message?: string) {
    super(message ?? code);
    this.name = 'ActivityReadError';
  }
}

function send(message: unknown): Promise<Response> {
  try {
    return chrome.runtime.sendMessage(message).then(
      (value) => (isResponse(value) ? value : failure('background-unavailable', 'No reply.')),
      (cause: unknown) => failure('background-unavailable', String(cause)),
    );
  } catch (cause) {
    return Promise.resolve(failure('background-unavailable', String(cause)));
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readError(response: Response): ActivityReadError {
  return response.ok
    ? new ActivityReadError('invalid-request', 'Unexpected reply.')
    : new ActivityReadError(response.code, response.message);
}

export async function readActivity(range: DateRange): Promise<ActivityData> {
  for (let attempt = 0; ; attempt++) {
    const response = await send({ type: 'activity:query', fromDate: range.fromDate, toDate: range.toDate });
    if (response.ok && 'days' in response) {
      const days = Array.isArray(response.days) ? response.days.filter(isDayRollup) : [];
      return { days, savingIssues: response.savingIssues, readAt: response.readAt };
    }
    const code: FailureCode = response.ok ? 'invalid-request' : response.code;
    const retryable = !isPermanent(code) && attempt < RETRY_DELAYS_MS.length;
    if (!retryable) throw new ActivityReadError(code, response.ok ? undefined : response.message);
    await wait(RETRY_DELAYS_MS[attempt]!);
  }
}

async function readVisitsPage(after: VisitCursor | undefined, range?: DateRange): Promise<Visit[]> {
  const response = await send({ type: 'visits:query', ...(after ? { after } : {}), ...(range ?? {}) });
  if (response.ok && 'visits' in response && Array.isArray(response.visits)) {
    return response.visits;
  }
  throw readError(response);
}

export async function collectVisits(readPage: (after?: VisitCursor) => Promise<Visit[]>): Promise<Visit[]> {
  const all: Visit[] = [];
  let after: VisitCursor | undefined;
  for (;;) {
    const page = await readPage(after);
    for (const visit of page) all.push(visit);
    const last = page[page.length - 1];
    if (!last || page.length < VISITS_PAGE_SIZE) return all;
    after = { startedAt: last.startedAt, id: last.id };
  }
}

export function readAllVisits(): Promise<Visit[]> {
  return collectVisits((after) => readVisitsPage(after));
}

export function readVisits(range: DateRange): Promise<Visit[]> {
  return collectVisits((after) => readVisitsPage(after, range));
}

export function onActivityChanged(listener: (dates: string[]) => void): () => void {
  const handler = (message: unknown, sender: chrome.runtime.MessageSender) => {
    const fromBackground = sender.id === chrome.runtime.id && !sender.tab;
    if (!fromBackground || messageType(message) !== 'activity:changed') return;
    const dates = (message as { dates?: unknown }).dates;
    if (Array.isArray(dates)) listener(dates.filter(isDateKey));
  };
  chrome.runtime.onMessage.addListener(handler);
  return () => chrome.runtime.onMessage.removeListener(handler);
}

export async function readUptime(range: DateRange): Promise<UptimeWindow[]> {
  const response = await send({ type: 'uptime:query', ...range });
  if (response.ok && 'windows' in response && Array.isArray(response.windows)) {
    return response.windows.filter(isUptimeWindow);
  }
  throw readError(response);
}

export async function readMirror(): Promise<MirrorConfig> {
  const response = await send({ type: 'mirror:get' });
  if (response.ok && 'config' in response) return parseMirrorConfig(response.config) ?? { ...DEFAULT_MIRROR_CONFIG };
  throw readError(response);
}

export async function saveMirror(config: MirrorConfig): Promise<MirrorConfig> {
  const response = await send({ type: 'mirror:set', config });
  if (response.ok && 'config' in response) return parseMirrorConfig(response.config) ?? config;
  throw readError(response);
}

export async function readMarkers(): Promise<DayMarkers> {
  const response = await send({ type: 'markers:get' });
  if (response.ok && 'markers' in response) return parseDayMarkers(response.markers);
  throw readError(response);
}

export async function saveMarker(date: string, marker: DayMarker | null): Promise<DayMarkers> {
  const response = await send({ type: 'markers:set', date, marker });
  if (response.ok && 'markers' in response) return parseDayMarkers(response.markers);
  throw readError(response);
}

export async function importVisits(visits: unknown[]): Promise<ImportSummary> {
  const response = await send({ type: 'visits:import', visits });
  if (response.ok && 'summary' in response) return response.summary;
  throw readError(response);
}

export async function deleteVisits(ids: string[]): Promise<number> {
  const response = await send({ type: 'visits:delete', ids });
  if (response.ok && 'deleted' in response) return response.deleted;
  throw readError(response);
}

export async function readStoreStats(): Promise<StoreStats> {
  const response = await send({ type: 'store:stats' });
  if (response.ok && 'stats' in response) return response.stats;
  throw readError(response);
}

export async function markExported(): Promise<StoreStats> {
  const response = await send({ type: 'store:markExported' });
  if (response.ok && 'stats' in response) return response.stats;
  throw readError(response);
}

void ({
  readActivity,
  readAllVisits,
  readVisits,
  readUptime,
  readMirror,
  saveMirror,
  readMarkers,
  saveMarker,
  importVisits,
  deleteVisits,
  readStoreStats,
  markExported,
  onActivityChanged,
} satisfies ActivitySource);
