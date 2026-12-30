// Generated activity for fixture builds. Same exports as `activitySource.live.ts`; never part of a
// live build because only the `#activity` alias imports it. Visits come first and look like a real
// week: a few runs a day at plausible hours, bursts of short visits with skips, loops, pauses and
// platform hops, the odd rebound. Rollups are derived from those visits so every page agrees.

import { addDays, dayCount, localDateKey, localMidnight, splitByLocalHour, type DateRange } from '../shared/time';
import {
  MAX_QUERY_DAYS,
  type ActivitySource,
  type ImportSummary,
  type StoreStats,
  type UptimeWindow,
} from '../shared/messages';
import { DEFAULT_MIRROR_CONFIG, type DayMarker, type DayMarkers, type MirrorConfig } from '../shared/mirror';
import { parseArchivedVisit } from '../shared/parseVisit';
import { PLATFORMS, emptyRollup, isQuickSkip, type ActivityData, type DayRollup, type Platform, type Visit } from '../shared/visit';

const HISTORY_DAYS = 60;
/** Weight per hour for where a run starts: lunch and late evening dominate. */
const HOUR_WEIGHTS = [2, 1, 0, 0, 0, 0, 0, 3, 6, 4, 2, 2, 7, 6, 2, 1, 2, 4, 3, 3, 4, 9, 10, 6];
const PLATFORM_WEIGHTS: [Platform, number][] = [['instagram', 0.42], ['youtube', 0.32], ['tiktok', 0.2], ['facebook', 0.06]];

function seeded(seed: number): () => number {
  let state = (seed % 2_147_483_646) + 1;
  return () => {
    state = (state * 48_271) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

function pick<T>(random: () => number, weighted: [T, number][]): T {
  const total = weighted.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = random() * total;
  for (const [value, weight] of weighted) {
    roll -= weight;
    if (roll <= 0) return value;
  }
  return weighted[weighted.length - 1]![0];
}

let serial = 0;
function nextId(): string {
  serial += 1;
  return `00000000-0000-4000-8000-${serial.toString(16).padStart(12, '0')}`;
}

/** One visit: class drawn first, then the numbers that make it so. */
function makeVisit(random: () => number, startedAt: number, platform: Platform): Visit {
  const videoMs = Math.round((8 + random() * 52) * 1000);
  const roll = random();
  let activeMs: number;
  if (roll < 0.22) activeMs = Math.round((0.8 + random() * 2) * 1000); // quick skip
  else if (roll < 0.32) activeMs = Math.round(videoMs * (1.2 + random() * 1.3)); // loop
  else if (roll < 0.78) activeMs = Math.round(videoMs * (0.9 + random() * 0.1)); // full
  else activeMs = Math.round(videoMs * (0.3 + random() * 0.55)); // skim
  const pauseMs = random() < 0.12 ? Math.round((20 + random() * 100) * 1000) : Math.round(random() * 3000);
  const spans = pauseMs > 10_000 && activeMs > 4000
    ? [{ from: 0, to: Math.round(activeMs / 2) }, { from: Math.round(activeMs / 2) + pauseMs, to: activeMs + pauseMs }]
    : [{ from: 0, to: activeMs }];
  const endedOffset = spans[spans.length - 1]!.to;
  const visit: Visit = {
    id: nextId(),
    platform,
    reelId: `fx${Math.floor(random() * 1e9).toString(36)}`,
    startedAt,
    endedOffset,
    activeMs,
    spans,
    videoMs,
    revision: 1 + Math.floor(activeMs / 2000),
    status: random() < 0.02 ? 'interrupted' : 'completed',
    rate: random() < 0.9 ? 1 : random() < 0.6 ? 1.5 : 2,
  };
  const passes = random();
  if (passes > 0.55) visit.passes = passes > 0.9 ? 3 + Math.floor(random() * 4) : 1 + Math.floor(random() * 2);
  if (random() < 0.05) visit.back = true;
  if (random() < 0.3) visit.mutedMs = Math.round(activeMs * (0.6 + random() * 0.4));
  if (activeMs > videoMs) visit.loops = 1 + Math.floor(random() * 2);
  if (random() < 0.08) visit.seeks = 1 + Math.floor(random() * 2);
  if (visit.status === 'completed') {
    const cause = random();
    visit.endCause = cause < 0.75 ? 'next' : cause < 0.9 ? 'ended' : cause < 0.95 ? 'closed' : 'left';
  }
  return visit;
}

/** A run: `count` visits back to back with a dominant platform and maybe one hop. */
function makeRun(random: () => number, start: number, count: number): Visit[] {
  let platform = pick(random, PLATFORM_WEIGHTS);
  const hopAt = random() < 0.35 ? Math.floor(count * (0.4 + random() * 0.55)) : -1;
  const visits: Visit[] = [];
  let cursor = start;
  for (let index = 0; index < count; index++) {
    if (index === hopAt) {
      platform = pick(random, PLATFORM_WEIGHTS.filter(([candidate]) => candidate !== platform));
    }
    const visit = makeVisit(random, cursor, platform);
    if (index === 0) {
      const entry = random();
      visit.entry = entry < 0.7 ? 'feed' : entry < 0.9 ? 'link' : 'external';
      if (random() < 0.45) visit.switchBurst = 2 + Math.floor(random() * 11);
    }
    if (index === count - 1 && random() < 0.55) {
      visit.returnedSameTab = true;
    }
    visits.push(visit);
    cursor += visit.endedOffset + Math.round((1 + random() * 3) * 1000);
  }
  return visits;
}

function visitsForDay(date: string, dayIndex: number, untilMs: number | undefined): Visit[] {
  const random = seeded(dayIndex * 7919 + 17);
  const midnight = localMidnight(date).getTime();
  const weekday = localMidnight(date).getDay();
  const runCount = (weekday === 0 || weekday === 6 ? 3 : 2) + Math.floor(random() * 3);
  const hours = new Set<number>();
  while (hours.size < runCount) {
    hours.add(pick(random, HOUR_WEIGHTS.map((weight, hour) => [hour, weight] as [number, number])));
  }
  const visits: Visit[] = [];
  for (const hour of [...hours].sort((a, b) => a - b)) {
    const start = midnight + hour * 3_600_000 + Math.round(random() * 50 * 60_000);
    if (untilMs !== undefined && start > untilMs) continue;
    const late = hour >= 21;
    const count = 3 + Math.floor(random() * (late ? 30 : 16));
    const run = makeRun(random, start, count);
    visits.push(...run);
    if (random() < 0.25) {
      const last = run[run.length - 1]!;
      const again = last.startedAt + last.endedOffset + Math.round((5 + random() * 8) * 60_000);
      if (untilMs === undefined || again <= untilMs) visits.push(...makeRun(random, again, 3 + Math.floor(random() * 6)));
    }
  }
  return visits.filter((visit) => untilMs === undefined || visit.startedAt + visit.endedOffset <= untilMs);
}

function rollupsFrom(visits: Visit[]): DayRollup[] {
  const rows = new Map<string, DayRollup>();
  const row = (date: string, platform: Platform) => {
    const key = `${date}|${platform}`;
    const existing = rows.get(key);
    if (existing) return existing;
    const created = emptyRollup(date, platform);
    rows.set(key, created);
    return created;
  };
  for (const visit of visits) {
    const startRow = row(localDateKey(visit.startedAt), visit.platform);
    startRow.visits += 1;
    if (visit.status === 'completed') {
      startRow.completed += 1;
      if (isQuickSkip(visit)) {
        startRow.quickSkips += 1;
      }
    }
    for (const span of visit.spans) {
      for (const slice of splitByLocalHour(visit.startedAt + span.from, visit.startedAt + span.to)) {
        const target = row(slice.date, visit.platform);
        target.activeMs += slice.ms;
        target.hourMs[slice.hour] = (target.hourMs[slice.hour] ?? 0) + slice.ms;
      }
    }
  }
  return [...rows.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : PLATFORMS.indexOf(a.platform) - PLATFORMS.indexOf(b.platform)));
}

interface Generated {
  key: string;
  visits: Visit[];
  days: DayRollup[];
  uptime: UptimeWindow[];
}

/** The browser is open from about 07:30 to past midnight, with an afternoon gap on some days. */
function uptimeFor(date: string, dayIndex: number, now: number | undefined): UptimeWindow[] {
  const random = seeded(dayIndex * 433 + 5);
  const midnight = localMidnight(date).getTime();
  const open = midnight + (7.5 + random()) * 3_600_000;
  const close = midnight + (24.5 + random()) * 3_600_000;
  const windows: UptimeWindow[] = [];
  if (random() < 0.4) {
    const gapStart = midnight + (14 + random() * 3) * 3_600_000;
    windows.push({ from: open, to: gapStart }, { from: gapStart + (1 + random()) * 3_600_000, to: close });
  } else {
    windows.push({ from: open, to: close });
  }
  return windows.map((window) => (now !== undefined && window.to > now ? { from: window.from, to: now } : window)).filter((window) => window.to > window.from);
}

let cache: Generated | undefined;

function generated(now: number): Generated {
  const key = `${localDateKey(now)}:${Math.floor(now / 300_000)}`;
  if (cache && cache.key === key) return cache;
  serial = 0;
  const today = localDateKey(now);
  const visits: Visit[] = [];
  for (let back = HISTORY_DAYS - 1; back >= 0; back--) {
    visits.push(...visitsForDay(addDays(today, -back), back, back === 0 ? now : undefined));
  }
  visits.sort((a, b) => a.startedAt - b.startedAt);
  const uptime: UptimeWindow[] = [];
  for (let back = HISTORY_DAYS - 1; back >= 0; back--) {
    uptime.push(...uptimeFor(addDays(today, -back), back, back === 0 ? now : undefined));
  }
  cache = { key, visits, days: rollupsFrom(visits), uptime };
  return cache;
}

function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 120));
}

function assertRange(range: DateRange): void {
  if (range.fromDate > range.toDate || dayCount(range.fromDate, range.toDate) > MAX_QUERY_DAYS) {
    throw new Error('Malformed range.');
  }
}

export async function readActivity(range: DateRange): Promise<ActivityData> {
  assertRange(range);
  const now = Date.now();
  const { days } = generated(now);
  await settle();
  return { days: days.filter((row) => row.date >= range.fromDate && row.date <= range.toDate), savingIssues: 0, readAt: now };
}

export async function readAllVisits(): Promise<Visit[]> {
  await settle();
  return generated(Date.now()).visits;
}

export async function readVisits(range: DateRange): Promise<Visit[]> {
  assertRange(range);
  await settle();
  return generated(Date.now()).visits.filter((visit) => {
    const date = localDateKey(visit.startedAt);
    return date >= range.fromDate && date <= range.toDate;
  });
}

export async function readUptime(range: DateRange): Promise<UptimeWindow[]> {
  assertRange(range);
  await settle();
  const fromMs = localMidnight(range.fromDate).getTime();
  const toMs = localMidnight(addDays(range.toDate, 1)).getTime();
  return generated(Date.now()).uptime.filter((window) => window.to >= fromMs && window.from <= toMs);
}

let fixtureMirror: MirrorConfig = { ...DEFAULT_MIRROR_CONFIG };
let fixtureMarkers: DayMarkers | undefined;
let fixtureLastExportedAt: number | undefined;
const fixtureDeleted = new Set<string>();
const fixtureImported: Visit[] = [];

function activeVisits(now: number): Visit[] {
  const base = generated(now).visits.filter((v) => !fixtureDeleted.has(v.id));
  if (fixtureImported.length === 0) return base;
  const byId = new Map(base.map((v) => [v.id, v]));
  for (const v of fixtureImported) byId.set(v.id, v);
  return [...byId.values()].sort((a, b) => a.startedAt - b.startedAt);
}

export async function readMirror(): Promise<MirrorConfig> {
  return { ...fixtureMirror };
}

export async function saveMirror(config: MirrorConfig): Promise<MirrorConfig> {
  fixtureMirror = { ...config };
  return { ...fixtureMirror };
}

export async function readMarkers(): Promise<DayMarkers> {
  if (!fixtureMarkers) {
    const today = localDateKey(Date.now());
    fixtureMarkers = { [addDays(today, -2)]: 'headache', [addDays(today, -5)]: 'low-energy' };
  }
  return { ...fixtureMarkers };
}

export async function saveMarker(date: string, marker: DayMarker | null): Promise<DayMarkers> {
  const current = await readMarkers();
  if (marker === null) delete current[date];
  else current[date] = marker;
  fixtureMarkers = current;
  return { ...fixtureMarkers };
}

export async function importVisits(raw: unknown[]): Promise<ImportSummary> {
  const now = Date.now();
  let added = 0;
  let skipped = 0;
  for (const item of raw) {
    const parsed = parseArchivedVisit(item, now);
    if (parsed) {
      fixtureImported.push(parsed);
      added += 1;
    } else {
      skipped += 1;
    }
  }
  return { added, updated: 0, skipped };
}

export async function deleteVisits(ids: string[]): Promise<number> {
  let deleted = 0;
  for (const id of ids) {
    if (!fixtureDeleted.has(id)) {
      fixtureDeleted.add(id);
      deleted += 1;
    }
  }
  return deleted;
}

export async function readStoreStats(): Promise<StoreStats> {
  const visits = activeVisits(Date.now());
  const dates = [...new Set(visits.map((v) => localDateKey(v.startedAt)))].sort();
  return {
    totalVisits: visits.length,
    recordedDays: dates.length,
    oldestDate: dates[0],
    newestDate: dates[dates.length - 1],
    lastExportedAt: fixtureLastExportedAt,
  };
}

export async function markExported(): Promise<StoreStats> {
  fixtureLastExportedAt = Date.now();
  return readStoreStats();
}

/** Fixtures never change; the listener is accepted so both sources share one signature. */
export function onActivityChanged(_listener: (dates: string[]) => void): () => void {
  return () => undefined;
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
