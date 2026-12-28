// Validates who is talking and what they sent, then dispatches to storage.
// Collectors may only save visits for the site they run on; pages may only read.

import { StorageError, type OpenDatabase } from './database';
import { readMirrorConfig, writeMirrorConfig } from './mirrorConfig';
import { readRollups, readVisits } from './readActivity';
import type { Uptime } from './uptime';
import { saveVisit } from './saveVisit';
import {
  MAX_QUERY_DAYS,
  VISITS_PAGE_SIZE,
  failure,
  messageType,
  parseMirrorSetRequest,
  parseQueryRequest,
  parseUptimeQueryRequest,
  parseVisitsQueryRequest,
  type Response,
} from '../shared/messages';
import { parseSaveRequest } from '../shared/parseVisit';
import { platformForUrl, platformOrigin } from '../shared/platforms';
import { addDays, dayCount, localMidnight } from '../shared/time';
import type { Platform } from '../shared/visit';

const RATE_CAPACITY = 20;
const RATE_REFILL_PER_MS = 1 / 1000;
const MAX_SAVING_ISSUES = 1_000_000;

export interface HandlerDeps {
  open: OpenDatabase;
  extensionId: string;
  /** `chrome.runtime.getURL('')`, the prefix of every extension page URL. */
  extensionOrigin: string;
  isFocusedTab: (tabId: number) => Promise<boolean>;
  onChanged: (dates: string[]) => void;
  now?: () => number;
  /** Alive ticks and windows (R21); optional so tests can leave it out. */
  uptime?: Uptime;
}

export interface MessageHandler {
  /** A promise for known messages; `undefined` means "not ours", so the listener returns false. */
  handle(message: unknown, sender: chrome.runtime.MessageSender): Promise<Response> | undefined;
  forgetTab(tabId: number): void;
  readonly savingIssues: number;
}

interface CollectorSender {
  tabId: number;
  documentId: string;
  platform: Platform;
}

function collectorSender(sender: chrome.runtime.MessageSender, extensionId: string): CollectorSender | undefined {
  if (sender.id !== extensionId) {
    return undefined;
  }
  const tabId = sender.tab?.id;
  const frameOk = sender.frameId === 0 && Number.isInteger(tabId) && (tabId as number) >= 0;
  if (!frameOk || typeof sender.documentId !== 'string' || sender.documentId.length === 0) {
    return undefined;
  }
  const platform = platformForUrl(sender.url);
  if (!platform || sender.origin !== platformOrigin(platform)) {
    return undefined;
  }
  return { tabId: tabId as number, documentId: sender.documentId, platform };
}

function isExtensionPage(sender: chrome.runtime.MessageSender, extensionId: string, extensionOrigin: string): boolean {
  if (sender.id !== extensionId || typeof sender.url !== 'string' || !sender.url.startsWith(extensionOrigin)) {
    return false;
  }
  if (sender.origin !== undefined && `${sender.origin}/` !== extensionOrigin) {
    return false;
  }
  // Top-level extension frames only: popups have no frameId; extension tabs (app.html) have frameId 0.
  if (sender.frameId !== undefined && sender.frameId !== 0) {
    return false;
  }
  if (sender.tab?.url !== undefined && !sender.tab.url.startsWith(extensionOrigin)) {
    return false;
  }
  return true;
}

interface Bucket {
  tokens: number;
  updatedAt: number;
}

function takeToken(buckets: Map<number, Bucket>, tabId: number, now: number): boolean {
  const bucket = buckets.get(tabId) ?? { tokens: RATE_CAPACITY, updatedAt: now };
  const elapsed = Math.max(0, now - bucket.updatedAt);
  const refilled = Math.min(RATE_CAPACITY, bucket.tokens + elapsed * RATE_REFILL_PER_MS);
  const allowed = refilled >= 1;
  buckets.set(tabId, { tokens: allowed ? refilled - 1 : refilled, updatedAt: now });
  return allowed;
}

export function createMessageHandler(deps: HandlerDeps): MessageHandler {
  const now = deps.now ?? (() => Date.now());
  const buckets = new Map<number, Bucket>();
  let savingIssues = 0;

  async function save(message: unknown, sender: chrome.runtime.MessageSender): Promise<Response> {
    const collector = collectorSender(sender, deps.extensionId);
    if (!collector) {
      return failure('invalid-request', 'Unexpected sender.');
    }
    const request = parseSaveRequest(message, now());
    if (!request || request.visit.platform !== collector.platform) {
      return failure('invalid-request', 'Malformed visit.');
    }
    if (!takeToken(buckets, collector.tabId, now())) {
      return failure('rate-limited');
    }
    const outcome = await saveVisit(deps.open, {
      visit: request.visit,
      tabId: collector.tabId,
      documentId: collector.documentId,
      now: now(),
    });
    if (!outcome.ok) {
      return failure(outcome.code);
    }
    if (outcome.stored && request.droppedSinceAck > 0) {
      savingIssues = Math.min(MAX_SAVING_ISSUES, savingIssues + request.droppedSinceAck);
    }
    if (outcome.dates.length > 0) {
      deps.onChanged(outcome.dates);
    }
    const focused = await deps.isFocusedTab(collector.tabId).catch(() => false);
    return { ok: true, focused, revision: request.visit.revision };
  }

  async function focus(sender: chrome.runtime.MessageSender): Promise<Response> {
    const collector = collectorSender(sender, deps.extensionId);
    if (!collector) {
      return failure('invalid-request', 'Unexpected sender.');
    }
    if (!takeToken(buckets, collector.tabId, now())) {
      return failure('rate-limited');
    }
    const focused = await deps.isFocusedTab(collector.tabId).catch(() => false);
    return { ok: true, focused };
  }

  async function query(message: unknown, sender: chrome.runtime.MessageSender): Promise<Response> {
    if (!isExtensionPage(sender, deps.extensionId, deps.extensionOrigin)) {
      return failure('invalid-request', 'Unexpected sender.');
    }
    const request = parseQueryRequest(message);
    if (!request || dayCount(request.fromDate, request.toDate) > MAX_QUERY_DAYS) {
      return failure('invalid-request', 'Malformed range.');
    }
    const days = await readRollups(deps.open, request.fromDate, request.toDate);
    return { ok: true, days, savingIssues, readAt: now() };
  }

  async function visitsPage(message: unknown, sender: chrome.runtime.MessageSender): Promise<Response> {
    if (!isExtensionPage(sender, deps.extensionId, deps.extensionOrigin)) {
      return failure('invalid-request', 'Unexpected sender.');
    }
    const request = parseVisitsQueryRequest(message);
    if (!request) {
      return failure('invalid-request', 'Malformed cursor or range.');
    }
    let window;
    if (request.fromDate !== undefined && request.toDate !== undefined) {
      if (dayCount(request.fromDate, request.toDate) > MAX_QUERY_DAYS) {
        return failure('invalid-request', 'Malformed range.');
      }
      window = {
        fromMs: localMidnight(request.fromDate).getTime(),
        toMs: localMidnight(addDays(request.toDate, 1)).getTime(),
      };
    }
    const visits = await readVisits(deps.open, request.after, VISITS_PAGE_SIZE, window);
    return { ok: true, visits };
  }

  async function uptime(message: unknown, sender: chrome.runtime.MessageSender): Promise<Response> {
    if (!isExtensionPage(sender, deps.extensionId, deps.extensionOrigin)) {
      return failure('invalid-request', 'Unexpected sender.');
    }
    const request = parseUptimeQueryRequest(message);
    if (!request || dayCount(request.fromDate, request.toDate) > MAX_QUERY_DAYS) {
      return failure('invalid-request', 'Malformed range.');
    }
    const fromMs = localMidnight(request.fromDate).getTime();
    const toMs = localMidnight(addDays(request.toDate, 1)).getTime();
    const windows = deps.uptime ? await deps.uptime.windows(fromMs, toMs) : [];
    return { ok: true, windows };
  }

  async function mirrorGet(sender: chrome.runtime.MessageSender): Promise<Response> {
    const allowedPage = isExtensionPage(sender, deps.extensionId, deps.extensionOrigin);
    const collector = allowedPage ? undefined : collectorSender(sender, deps.extensionId);
    if (!allowedPage && !collector) {
      return failure('invalid-request', 'Unexpected sender.');
    }
    if (collector && !takeToken(buckets, collector.tabId, now())) {
      return failure('rate-limited');
    }
    const config = await readMirrorConfig(deps.open);
    return { ok: true, config };
  }

  async function mirrorSet(message: unknown, sender: chrome.runtime.MessageSender): Promise<Response> {
    if (!isExtensionPage(sender, deps.extensionId, deps.extensionOrigin)) {
      return failure('invalid-request', 'Unexpected sender.');
    }
    const request = parseMirrorSetRequest(message);
    if (!request) {
      return failure('invalid-request', 'Malformed mirror config.');
    }
    const config = await writeMirrorConfig(deps.open, request.config);
    return { ok: true, config };
  }

  function guarded(work: () => Promise<Response>): Promise<Response> {
    deps.uptime?.tick();
    return work().catch((cause: unknown) => {
      console.error('[DoomGauge] background request failed', cause);
      const message = cause instanceof StorageError ? cause.message : 'Unexpected failure.';
      return failure('storage-failed', message);
    });
  }

  return {
    handle(message, sender) {
      switch (messageType(message)) {
        case 'visit:save':
          return guarded(() => save(message, sender));
        case 'focus:check':
          return guarded(() => focus(sender));
        case 'activity:query':
          return guarded(() => query(message, sender));
        case 'visits:query':
          return guarded(() => visitsPage(message, sender));
        case 'uptime:query':
          return guarded(() => uptime(message, sender));
        case 'mirror:get':
          return guarded(() => mirrorGet(sender));
        case 'mirror:set':
          return guarded(() => mirrorSet(message, sender));
        default:
          return undefined;
      }
    },
    forgetTab(tabId) {
      buckets.delete(tabId);
    },
    get savingIssues() {
      return savingIssues;
    },
  };
}
