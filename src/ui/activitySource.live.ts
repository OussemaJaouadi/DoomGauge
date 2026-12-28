// Reads rollups and raw visits from the background and relays its change notices. Selected by
// the `#activity` alias in live builds; `activitySource.fixtures.ts` has the same exports for
// fixture builds.

import {
  VISITS_PAGE_SIZE,
  failure,
  isDayRollup,
  isPermanent,
  isResponse,
  messageType,
  isUptimeWindow,
  type ActivitySource,
  type FailureCode,
  type Response,
  type UptimeWindow,
  type VisitCursor,
} from '../shared/messages';
import { DEFAULT_MIRROR_CONFIG, parseMirrorConfig, type MirrorConfig } from '../shared/mirror';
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

export async function readActivity(range: DateRange): Promise<ActivityData> {
  for (let attempt = 0; ; attempt++) {
    const response = await send({ type: 'activity:query', fromDate: range.fromDate, toDate: range.toDate });
    if (response.ok && 'days' in response) {
      // One malformed row is skipped rather than blanking the whole page.
      const days = Array.isArray(response.days) ? response.days.filter(isDayRollup) : [];
      return { days, savingIssues: response.savingIssues, readAt: response.readAt };
    }
    const code: FailureCode = response.ok ? 'invalid-request' : response.code;
    const retryable = !isPermanent(code) && attempt < RETRY_DELAYS_MS.length;
    if (!retryable) {
      throw new ActivityReadError(code, response.ok ? undefined : response.message);
    }
    await wait(RETRY_DELAYS_MS[attempt]!);
  }
}

function readError(response: Response): ActivityReadError {
  return response.ok
    ? new ActivityReadError('invalid-request', 'Unexpected reply.')
    : new ActivityReadError(response.code, response.message);
}

async function readVisitsPage(after: VisitCursor | undefined, range?: DateRange): Promise<Visit[]> {
  const response = await send({ type: 'visits:query', ...(after ? { after } : {}), ...(range ?? {}) });
  if (response.ok && 'visits' in response && Array.isArray(response.visits)) {
    return response.visits;
  }
  throw readError(response);
}

/** Every stored visit, page by page; a short page ends the walk. A failed page fails the whole read. */
export async function collectVisits(readPage: (after?: VisitCursor) => Promise<Visit[]>): Promise<Visit[]> {
  const all: Visit[] = [];
  let after: VisitCursor | undefined;
  for (;;) {
    const page = await readPage(after);
    for (const visit of page) {
      all.push(visit);
    }
    const last = page[page.length - 1];
    if (!last || page.length < VISITS_PAGE_SIZE) {
      return all;
    }
    after = { startedAt: last.startedAt, id: last.id };
  }
}

export function readAllVisits(): Promise<Visit[]> {
  return collectVisits((after) => readVisitsPage(after));
}

/** Visits that started inside the local days of `range`. */
export function readVisits(range: DateRange): Promise<Visit[]> {
  return collectVisits((after) => readVisitsPage(after, range));
}

export function onActivityChanged(listener: (dates: string[]) => void): () => void {
  const handler = (message: unknown, sender: chrome.runtime.MessageSender) => {
    const fromBackground = sender.id === chrome.runtime.id && !sender.tab;
    if (!fromBackground || messageType(message) !== 'activity:changed') {
      return;
    }
    const dates = (message as { dates?: unknown }).dates;
    if (Array.isArray(dates)) {
      listener(dates.filter(isDateKey));
    }
  };
  chrome.runtime.onMessage.addListener(handler);
  return () => chrome.runtime.onMessage.removeListener(handler);
}

/** Uptime windows overlapping the local days of `range` (R21). */
export async function readUptime(range: DateRange): Promise<UptimeWindow[]> {
  const response = await send({ type: 'uptime:query', ...range });
  if (response.ok && 'windows' in response && Array.isArray(response.windows)) {
    return response.windows.filter(isUptimeWindow);
  }
  throw readError(response);
}

export async function readMirror(): Promise<MirrorConfig> {
  const response = await send({ type: 'mirror:get' });
  if (response.ok && 'config' in response) {
    return parseMirrorConfig(response.config) ?? { ...DEFAULT_MIRROR_CONFIG };
  }
  throw readError(response);
}

export async function saveMirror(config: MirrorConfig): Promise<MirrorConfig> {
  const response = await send({ type: 'mirror:set', config });
  if (response.ok && 'config' in response) {
    return parseMirrorConfig(response.config) ?? config;
  }
  throw readError(response);
}

void ({ readActivity, readAllVisits, readVisits, readUptime, readMirror, saveMirror, onActivityChanged } satisfies ActivitySource);
