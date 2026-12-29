// Validation of visit payloads (live collector saves and historical JSON imports).
// Builds a new object from known fields only and enforces every contract invariant.

import {
  MAX_DROPPED,
  MAX_FUTURE_MS,
  MAX_SPANS,
  MAX_VIDEO_MS,
  MAX_VISIT_AGE_MS,
  type SaveRequest,
} from './messages';
import { UUID, isCount, isRecord } from './parseRequest';
import { REEL_ID_PATTERN } from './platforms';
import {
  END_CAUSES,
  ENTRY_ROUTES,
  MAX_LOOPS,
  MAX_PASSES,
  MAX_RATE,
  MAX_SEEKS,
  MAX_SWITCH_BURST,
  MIN_RATE,
  VISIT_STATUSES,
  isPlatform,
  spanTotal,
  type ActiveSpan,
  type EndCause,
  type EntryRoute,
  type Visit,
  type VisitStatus,
} from './visit';

const MIN_ARCHIVE_EPOCH_MS = Date.UTC(2020, 0, 1);

function parseSpans(value: unknown, endedOffset: number): ActiveSpan[] | undefined {
  if (!Array.isArray(value) || value.length > MAX_SPANS) return undefined;
  const spans: ActiveSpan[] = [];
  let previousEnd = 0;
  for (const item of value) {
    if (!isRecord(item)) return undefined;
    const { from, to } = item;
    const ordered = Number.isSafeInteger(from) && Number.isSafeInteger(to)
      && (from as number) >= previousEnd && (to as number) > (from as number) && (to as number) <= endedOffset;
    if (!ordered) return undefined;
    spans.push({ from: from as number, to: to as number });
    previousEnd = to as number;
  }
  return spans;
}

/** A new `Visit` built only from valid, known fields; `undefined` when anything is off. */
export function parseVisit(value: unknown, now: number, minStart = now - MAX_VISIT_AGE_MS): Visit | undefined {
  if (!isRecord(value)) return undefined;
  const { id, platform, reelId, startedAt, endedOffset, activeMs, videoMs, revision, status } = value;
  const { passes, back, entry, endCause, rate, mutedMs, loops, seeks, switchBurst, returnedSameTab } = value;
  if (typeof id !== 'string' || !UUID.test(id) || !isPlatform(platform)) return undefined;
  const maxEnd = now + MAX_FUTURE_MS;
  const validStart = Number.isSafeInteger(startedAt) && (startedAt as number) >= minStart && (startedAt as number) <= maxEnd;
  if (!validStart || !isCount(endedOffset, MAX_VISIT_AGE_MS) || (startedAt as number) + endedOffset > maxEnd) return undefined;
  const spans = parseSpans(value.spans, endedOffset);
  if (!spans || !Number.isSafeInteger(activeMs) || spanTotal(spans) !== activeMs) return undefined;
  if (!Number.isSafeInteger(revision) || (revision as number) < 1) return undefined;
  if (!(VISIT_STATUSES as readonly unknown[]).includes(status)) return undefined;
  if (reelId !== undefined && (typeof reelId !== 'string' || !REEL_ID_PATTERN.test(reelId))) return undefined;
  if (videoMs !== undefined && (!Number.isSafeInteger(videoMs) || (videoMs as number) < 1 || (videoMs as number) > MAX_VIDEO_MS)) return undefined;

  const visit: Visit = {
    id: id.toLowerCase(),
    platform,
    startedAt: startedAt as number,
    endedOffset,
    activeMs: activeMs as number,
    spans,
    revision: revision as number,
    status: status as VisitStatus,
  };
  if (reelId !== undefined) visit.reelId = reelId;
  if (videoMs !== undefined) visit.videoMs = videoMs as number;
  if (passes !== undefined) {
    if (!isCount(passes, MAX_PASSES)) return undefined;
    visit.passes = passes;
  }
  if (back !== undefined) {
    if (typeof back !== 'boolean') return undefined;
    visit.back = back;
  }
  if (entry !== undefined) {
    if (!(ENTRY_ROUTES as readonly unknown[]).includes(entry)) return undefined;
    visit.entry = entry as EntryRoute;
  }
  if (endCause !== undefined) {
    if (!(END_CAUSES as readonly unknown[]).includes(endCause)) return undefined;
    visit.endCause = endCause as EndCause;
  }
  if (rate !== undefined) {
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < MIN_RATE || rate > MAX_RATE) return undefined;
    visit.rate = Math.round(rate * 100) / 100;
  }
  if (mutedMs !== undefined) {
    if (!isCount(mutedMs, visit.activeMs)) return undefined;
    visit.mutedMs = mutedMs;
  }
  if (loops !== undefined) {
    if (!isCount(loops, MAX_LOOPS)) return undefined;
    visit.loops = loops;
  }
  if (seeks !== undefined) {
    if (!isCount(seeks, MAX_SEEKS)) return undefined;
    visit.seeks = seeks;
  }
  if (switchBurst !== undefined) {
    if (!isCount(switchBurst, MAX_SWITCH_BURST)) return undefined;
    visit.switchBurst = switchBurst;
  }
  if (returnedSameTab !== undefined) {
    if (typeof returnedSameTab !== 'boolean') return undefined;
    visit.returnedSameTab = returnedSameTab;
  }
  return visit;
}

/** Historical import validation: keeps all structural invariants while allowing older timestamps. */
export function parseArchivedVisit(value: unknown, now: number): Visit | undefined {
  return parseVisit(value, now, MIN_ARCHIVE_EPOCH_MS);
}

export function parseSaveRequest(message: unknown, now: number): SaveRequest | undefined {
  if (!isRecord(message) || message.type !== 'visit:save') return undefined;
  const visit = parseVisit(message.visit, now);
  const dropped = message.droppedSinceAck === undefined ? 0 : message.droppedSinceAck;
  if (!visit || !isCount(dropped, MAX_DROPPED)) return undefined;
  return { type: 'visit:save', visit, droppedSinceAck: dropped };
}
