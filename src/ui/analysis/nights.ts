// First and last visit timestamps per recorded local day, used by circadian drift.

import { localDateKey } from '../../shared/time';
import type { Platform, Visit } from '../../shared/visit';
import { visitEnd } from './classify';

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
