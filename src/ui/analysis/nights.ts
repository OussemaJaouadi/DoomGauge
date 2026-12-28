// Time-of-day facts (R12): the hour vector, night share, concentration, offline windows.

import { addDays, dayCount, localDateKey, splitByLocalHour } from '../../shared/time';
import { PLATFORMS, type Platform, type PlatformValues, type Visit } from '../../shared/visit';
import { visitEnd } from './classify';

export interface NightWindow {
  /** Inclusive start hour, exclusive end hour, wrapping midnight. */
  startHour: number;
  endHour: number;
}

/** Local hours counted as evening and night by default: 18..23 and 0..5 (R22). */
export const DEFAULT_NIGHT: NightWindow = { startHour: 18, endHour: 6 };
export const TOP_HOURS = 3;

export function isNightHour(hour: number, window: NightWindow = DEFAULT_NIGHT): boolean {
  return hour >= window.startHour || hour < window.endHour;
}

/** Active ms per local hour, summed over every span of every visit. */
export function hourVector(visits: Visit[]): number[] {
  const hours = new Array<number>(24).fill(0);
  for (const visit of visits) {
    for (const span of visit.spans) {
      for (const slice of splitByLocalHour(visit.startedAt + span.from, visit.startedAt + span.to)) {
        hours[slice.hour] = (hours[slice.hour] ?? 0) + slice.ms;
      }
    }
  }
  return hours;
}

/** Active ms per local hour for one date only. */
export function hourVectorOn(visits: Visit[], date: string): number[] {
  const hours = new Array<number>(24).fill(0);
  for (const visit of visits) {
    for (const span of visit.spans) {
      for (const slice of splitByLocalHour(visit.startedAt + span.from, visit.startedAt + span.to)) {
        if (slice.date === date) {
          hours[slice.hour] = (hours[slice.hour] ?? 0) + slice.ms;
        }
      }
    }
  }
  return hours;
}

/** Share of active ms inside the night window; undefined when nothing is active. */
export function nightShare(hours: number[], window: NightWindow = DEFAULT_NIGHT): number | undefined {
  const total = hours.reduce((sum, ms) => sum + ms, 0);
  if (total === 0) {
    return undefined;
  }
  const night = hours.reduce((sum, ms, hour) => (isNightHour(hour, window) ? sum + ms : sum), 0);
  return night / total;
}

export interface Concentration {
  share: number;
  /** The busiest hours, busiest first. */
  hours: number[];
}

/** Share of active ms in the `TOP_HOURS` busiest hours; undefined when nothing is active. */
export function concentration(hours: number[]): Concentration | undefined {
  const total = hours.reduce((sum, ms) => sum + ms, 0);
  if (total === 0) {
    return undefined;
  }
  const ranked = hours.map((ms, hour) => ({ ms, hour })).filter((entry) => entry.ms > 0).sort((a, b) => b.ms - a.ms).slice(0, TOP_HOURS);
  return { share: ranked.reduce((sum, entry) => sum + entry.ms, 0) / total, hours: ranked.map((entry) => entry.hour) };
}

/** Active ms per platform per local hour on one date. */
export function platformHours(visits: Visit[], date: string): PlatformValues[] {
  const columns: PlatformValues[] = Array.from({ length: 24 }, () => ({ youtube: 0, instagram: 0, facebook: 0 }));
  for (const visit of visits) {
    for (const span of visit.spans) {
      for (const slice of splitByLocalHour(visit.startedAt + span.from, visit.startedAt + span.to)) {
        if (slice.date === date) {
          columns[slice.hour]![visit.platform] += slice.ms;
        }
      }
    }
  }
  return columns;
}

/** Platform with the most active ms in each hour; undefined for idle hours. */
export function dominantPlatforms(visits: Visit[], date: string): (Platform | undefined)[] {
  return platformHours(visits, date).map((column) => {
    let best: Platform | undefined;
    let bestMs = 0;
    for (const platform of PLATFORMS) {
      if (column[platform] > bestMs) {
        bestMs = column[platform];
        best = platform;
      }
    }
    return best;
  });
}

export interface DayEdges {
  date: string;
  firstStart: number;
  firstPlatform: Platform;
  lastEnd: number;
  lastPlatform: Platform;
}

/** First visit start and last visit end for every date that has visits. */
export function dayEdges(visits: Visit[]): Map<string, DayEdges> {
  const edges = new Map<string, DayEdges>();
  for (const visit of visits) {
    const date = localDateKey(visit.startedAt);
    const end = visitEnd(visit);
    const current = edges.get(date);
    if (!current) {
      edges.set(date, { date, firstStart: visit.startedAt, firstPlatform: visit.platform, lastEnd: end, lastPlatform: visit.platform });
      continue;
    }
    if (visit.startedAt < current.firstStart) {
      current.firstStart = visit.startedAt;
      current.firstPlatform = visit.platform;
    }
    if (end > current.lastEnd) {
      current.lastEnd = end;
      current.lastPlatform = visit.platform;
    }
  }
  return edges;
}

export interface OfflineWindow {
  /** The night from `fromDate` to the following morning. */
  fromDate: string;
  toDate: string;
  /** Undefined when either side has no visits; shown as unknown. */
  last?: DayEdges;
  first?: DayEdges;
  ms?: number;
  /** Share of the gap the browser was open for, from uptime windows (R21). */
  witnessed?: number;
}

/** One entry per night from `fromDate` to `toDate` exclusive of the final morning's own night. */
export function offlineWindows(visits: Visit[], fromDate: string, toDate: string): OfflineWindow[] {
  const edges = dayEdges(visits);
  const nights: OfflineWindow[] = [];
  const count = Math.max(0, dayCount(fromDate, toDate) - 1);
  for (let offset = 0; offset < count; offset++) {
    const date = addDays(fromDate, offset);
    const next = addDays(date, 1);
    const last = edges.get(date);
    const first = edges.get(next);
    const window: OfflineWindow = { fromDate: date, toDate: next };
    if (last) {
      window.last = last;
    }
    if (first) {
      window.first = first;
    }
    if (last && first && first.firstStart >= last.lastEnd) {
      window.ms = first.firstStart - last.lastEnd;
    }
    nights.push(window);
  }
  return nights;
}
