// Validates who is talking and what they sent, then dispatches to storage.
// Collectors may only save visits for the site they run on; pages may manage local config/data.

import { StorageError, type OpenDatabase } from './database';
import { deleteVisits, importVisits, readStoreStats } from './importVisits';
import {
  readDayMarkers,
  readMirrorConfig,
  writeDayMarker,
  writeLastExportedAt,
  writeMirrorConfig,
} from './mirrorConfig';
import { readRollups, readVisits } from './readActivity';
import { saveVisit } from './saveVisit';
import type { TabContext } from './tabContext';
import type { Uptime } from './uptime';
import { MAX_IMPORT_VISITS, MAX_QUERY_DAYS, VISITS_PAGE_SIZE, failure, type Response } from '../shared/messages';
import {
  isRecord,
  messageType,
  parseMarkersSetRequest,
  parseMirrorLeaveRequest,
  parseMirrorSetRequest,
  parseQueryRequest,
  parseUptimeQueryRequest,
  parseVisitsDeleteRequest,
  parseVisitsQueryRequest,
} from '../shared/parseRequest';
import type { ExitMode, MirrorConfig } from '../shared/mirror';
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
  onMirrorChanged?: (config: MirrorConfig) => void;
  onLeaveTab?: (tabId: number, exitMode: ExitMode) => Promise<ExitMode | 'fallback-blank'>;
  tabContext?: TabContext;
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
  if (sender.id !== extensionId) return undefined;
  const tabId = sender.tab?.id;
  const frameOk = sender.frameId === 0 && Number.isInteger(tabId) && (tabId as number) >= 0;
  if (!frameOk) return undefined;
  if (sender.documentId !== undefined && (typeof sender.documentId !== 'string' || sender.documentId.length === 0)) {
    return undefined;
  }
  const platform = platformForUrl(sender.url);
  if (!platform) return undefined;
  if (sender.origin !== undefined && sender.origin !== platformOrigin(platform)) return undefined;
  const documentId = sender.documentId ?? `tab:${tabId}:${platform}`;
  return { tabId: tabId as number, documentId, platform };
}

function isExtensionPage(sender: chrome.runtime.MessageSender, extensionId: string, extensionOrigin: string): boolean {
  if (sender.id !== extensionId || typeof sender.url !== 'string' || !sender.url.startsWith(extensionOrigin)) return false;
  if (sender.origin !== undefined && `${sender.origin}/` !== extensionOrigin) return false;
  if (sender.frameId !== undefined && sender.frameId !== 0) return false;
  if (sender.tab?.url !== undefined && !sender.tab.url.startsWith(extensionOrigin)) return false;
  return true;
}

interface Bucket { tokens: number; updatedAt: number; }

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
  let cachedMirror: MirrorConfig | undefined;

  async function getMirrorConfig(): Promise<MirrorConfig> {
    if (!cachedMirror) cachedMirror = await readMirrorConfig(deps.open);
    return cachedMirror;
  }

  async function save(message: unknown, sender: chrome.runtime.MessageSender): Promise<Response> {
    const collector = collectorSender(sender, deps.extensionId);
    if (!collector) return failure('invalid-request', 'Unexpected sender.');
    const request = parseSaveRequest(message, now());
    if (!request || request.visit.platform !== collector.platform) return failure('invalid-request', 'Malformed visit.');
    if (!takeToken(buckets, collector.tabId, now())) return failure('rate-limited');
    deps.tabContext?.markReelTab(collector.tabId);

    const config = await getMirrorConfig();
    if (!config.platforms[collector.platform]) {
      return { ok: true, focused: false, revision: request.visit.revision, tracked: false };
    }
    const burst = request.visit.switchBurst === undefined
      ? deps.tabContext?.peekSwitchBurst(request.visit, config.sessionGapMs, now())
      : undefined;
    const visit = burst !== undefined ? { ...request.visit, switchBurst: burst } : request.visit;

    const outcome = await saveVisit(deps.open, {
      visit,
      tabId: collector.tabId,
      documentId: collector.documentId,
      now: now(),
    });
    if (!outcome.ok) return failure(outcome.code);
    const sitting = outcome.stored
      ? deps.tabContext?.recordVisit(visit, config.sessionGapMs, now())
      : deps.tabContext?.currentSitting(config.sessionGapMs, now());
    if (outcome.stored && request.droppedSinceAck > 0) {
      savingIssues = Math.min(MAX_SAVING_ISSUES, savingIssues + request.droppedSinceAck);
    }
    if (outcome.dates.length > 0) deps.onChanged(outcome.dates);
    const focused = await deps.isFocusedTab(collector.tabId).catch(() => false);
    return sitting ? { ok: true, focused, revision: request.visit.revision, sitting } : { ok: true, focused, revision: request.visit.revision };
  }

  async function focus(sender: chrome.runtime.MessageSender): Promise<Response> {
    const collector = collectorSender(sender, deps.extensionId);
    if (!collector) return failure('invalid-request', 'Unexpected sender.');
    if (!takeToken(buckets, collector.tabId, now())) return failure('rate-limited');
    const config = await getMirrorConfig();
    if (!config.platforms[collector.platform]) {
      return { ok: true, focused: false, tracked: false };
    }
    deps.tabContext?.markReelTab(collector.tabId);
    const focused = await deps.isFocusedTab(collector.tabId).catch(() => false);
    const sitting = deps.tabContext?.currentSitting(config.sessionGapMs, now());
    return sitting ? { ok: true, focused, sitting } : { ok: true, focused };
  }

  async function query(message: unknown, sender: chrome.runtime.MessageSender): Promise<Response> {
    if (!isExtensionPage(sender, deps.extensionId, deps.extensionOrigin)) return failure('invalid-request', 'Unexpected sender.');
    const request = parseQueryRequest(message);
    if (!request || dayCount(request.fromDate, request.toDate) > MAX_QUERY_DAYS) return failure('invalid-request', 'Malformed range.');
    const days = await readRollups(deps.open, request.fromDate, request.toDate);
    return { ok: true, days, savingIssues, readAt: now() };
  }

  async function visitsPage(message: unknown, sender: chrome.runtime.MessageSender): Promise<Response> {
    if (!isExtensionPage(sender, deps.extensionId, deps.extensionOrigin)) return failure('invalid-request', 'Unexpected sender.');
    const request = parseVisitsQueryRequest(message);
    if (!request) return failure('invalid-request', 'Malformed cursor or range.');
    let window;
    if (request.fromDate !== undefined && request.toDate !== undefined) {
      if (dayCount(request.fromDate, request.toDate) > MAX_QUERY_DAYS) return failure('invalid-request', 'Malformed range.');
      window = { fromMs: localMidnight(request.fromDate).getTime(), toMs: localMidnight(addDays(request.toDate, 1)).getTime() };
    }
    const visits = await readVisits(deps.open, request.after, VISITS_PAGE_SIZE, window);
    return { ok: true, visits, savingIssues };
  }

  async function uptime(message: unknown, sender: chrome.runtime.MessageSender): Promise<Response> {
    if (!isExtensionPage(sender, deps.extensionId, deps.extensionOrigin)) return failure('invalid-request', 'Unexpected sender.');
    const request = parseUptimeQueryRequest(message);
    if (!request || dayCount(request.fromDate, request.toDate) > MAX_QUERY_DAYS) return failure('invalid-request', 'Malformed range.');
    const fromMs = localMidnight(request.fromDate).getTime();
    const toMs = localMidnight(addDays(request.toDate, 1)).getTime();
    const windows = deps.uptime ? await deps.uptime.windows(fromMs, toMs) : [];
    return { ok: true, windows };
  }

  async function mirrorGet(sender: chrome.runtime.MessageSender): Promise<Response> {
    const allowedPage = isExtensionPage(sender, deps.extensionId, deps.extensionOrigin);
    const collector = allowedPage ? undefined : collectorSender(sender, deps.extensionId);
    if (!allowedPage && !collector) return failure('invalid-request', 'Unexpected sender.');
    if (collector && !takeToken(buckets, collector.tabId, now())) return failure('rate-limited');
    return { ok: true, config: await getMirrorConfig() };
  }

  async function mirrorSet(message: unknown, sender: chrome.runtime.MessageSender): Promise<Response> {
    if (!isExtensionPage(sender, deps.extensionId, deps.extensionOrigin)) return failure('invalid-request', 'Unexpected sender.');
    const request = parseMirrorSetRequest(message);
    if (!request) return failure('invalid-request', 'Malformed mirror config.');
    const config = await writeMirrorConfig(deps.open, request.config);
    cachedMirror = config;
    deps.onMirrorChanged?.(config);
    return { ok: true, config };
  }

  async function mirrorLeave(message: unknown, sender: chrome.runtime.MessageSender): Promise<Response> {
    const collector = collectorSender(sender, deps.extensionId);
    if (!collector) return failure('invalid-request', 'Unexpected sender.');
    if (!takeToken(buckets, collector.tabId, now())) return failure('rate-limited');
    const request = parseMirrorLeaveRequest(message);
    if (!request) return failure('invalid-request', 'Malformed exit mode.');
    const action = deps.onLeaveTab ? await deps.onLeaveTab(collector.tabId, request.exitMode) : 'fallback-blank';
    return { ok: true, action };
  }

  async function markersGet(sender: chrome.runtime.MessageSender): Promise<Response> {
    if (!isExtensionPage(sender, deps.extensionId, deps.extensionOrigin)) return failure('invalid-request', 'Unexpected sender.');
    return { ok: true, markers: await readDayMarkers(deps.open) };
  }

  async function markersSet(message: unknown, sender: chrome.runtime.MessageSender): Promise<Response> {
    if (!isExtensionPage(sender, deps.extensionId, deps.extensionOrigin)) return failure('invalid-request', 'Unexpected sender.');
    const request = parseMarkersSetRequest(message);
    if (!request) return failure('invalid-request', 'Malformed day marker.');
    return { ok: true, markers: await writeDayMarker(deps.open, request.date, request.marker) };
  }

  async function handleImport(message: unknown, sender: chrome.runtime.MessageSender): Promise<Response> {
    if (!isExtensionPage(sender, deps.extensionId, deps.extensionOrigin)) return failure('invalid-request', 'Unexpected sender.');
    if (!isRecord(message) || !Array.isArray(message.visits) || message.visits.length > MAX_IMPORT_VISITS) {
      return failure('invalid-request', 'Malformed or oversized import payload.');
    }
    const result = await importVisits(deps.open, message.visits, now());
    if (result.dates.length > 0) deps.onChanged(result.dates);
    return { ok: true, summary: result.summary };
  }

  async function handleDelete(message: unknown, sender: chrome.runtime.MessageSender): Promise<Response> {
    if (!isExtensionPage(sender, deps.extensionId, deps.extensionOrigin)) return failure('invalid-request', 'Unexpected sender.');
    const request = parseVisitsDeleteRequest(message);
    if (!request) return failure('invalid-request', 'Malformed delete request.');
    const result = await deleteVisits(deps.open, request.ids);
    if (result.dates.length > 0) deps.onChanged(result.dates);
    return { ok: true, deleted: result.deleted };
  }

  async function handleStoreStats(sender: chrome.runtime.MessageSender, mark: boolean): Promise<Response> {
    if (!isExtensionPage(sender, deps.extensionId, deps.extensionOrigin)) return failure('invalid-request', 'Unexpected sender.');
    if (mark) await writeLastExportedAt(deps.open, now());
    return { ok: true, stats: await readStoreStats(deps.open) };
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
        case 'visit:save': return guarded(() => save(message, sender));
        case 'focus:check': return guarded(() => focus(sender));
        case 'activity:query': return guarded(() => query(message, sender));
        case 'visits:query': return guarded(() => visitsPage(message, sender));
        case 'uptime:query': return guarded(() => uptime(message, sender));
        case 'mirror:get': return guarded(() => mirrorGet(sender));
        case 'mirror:set': return guarded(() => mirrorSet(message, sender));
        case 'mirror:leave': return guarded(() => mirrorLeave(message, sender));
        case 'markers:get': return guarded(() => markersGet(sender));
        case 'markers:set': return guarded(() => markersSet(message, sender));
        case 'visits:import': return guarded(() => handleImport(message, sender));
        case 'visits:delete': return guarded(() => handleDelete(message, sender));
        case 'store:stats': return guarded(() => handleStoreStats(sender, false));
        case 'store:markExported': return guarded(() => handleStoreStats(sender, true));
        default: return undefined;
      }
    },
    forgetTab(tabId) {
      buckets.delete(tabId);
      deps.tabContext?.forgetTab(tabId);
    },
    get savingIssues() {
      return savingIssues;
    },
  };
}
