// Across-weeks facts (R12, last bullet). Shown as shapes until enough days are recorded.

import { addDays, dayCount, localDateKey, localMidnight } from '../../shared/time';
import { PLATFORMS, type PlatformValues, type Visit } from '../../shared/visit';
import { median } from './classify';
import { dayEdges, hourVector } from './nights';

export const WEEKS_MIN_DAYS = 28;

/** Distinct local days with at least one visit. */
export function recordedDays(visits: Visit[]): number {
  const days = new Set<string>();
  for (const visit of visits) {
    days.add(localDateKey(visit.startedAt));
  }
  return days.size;
}

function bucketByDate(visits: Visit[]): Map<string, Visit[]> {
  const byDate = new Map<string, Visit[]>();
  for (const visit of visits) {
    const date = localDateKey(visit.startedAt);
    const list = byDate.get(date);
    if (list) {
      list.push(visit);
    } else {
      byDate.set(date, [visit]);
    }
  }
  return byDate;
}

/** Mean active ms per weekday, Monday first, over the calendar days of the range. */
export function weekdayProfile(visits: Visit[], fromDate: string, toDate: string): number[] {
  const activeByDate = new Map<string, number>();
  for (const visit of visits) {
    const date = localDateKey(visit.startedAt);
    if (date >= fromDate && date <= toDate) {
      activeByDate.set(date, (activeByDate.get(date) ?? 0) + visit.activeMs);
    }
  }
  const totals = new Array<number>(7).fill(0);
  const counts = new Array<number>(7).fill(0);
  const days = Math.max(0, dayCount(fromDate, toDate));
  for (let offset = 0; offset < days; offset++) {
    const date = addDays(fromDate, offset);
    const weekday = (localMidnight(date).getDay() + 6) % 7;
    counts[weekday] = (counts[weekday] ?? 0) + 1;
    totals[weekday] = (totals[weekday] ?? 0) + (activeByDate.get(date) ?? 0);
  }
  return totals.map((total, index) => ((counts[index] ?? 0) > 0 ? total / counts[index]! : 0));
}

export interface WeekSlice {
  fromDate: string;
  toDate: string;
  visits: Visit[];
}

/** Consecutive 7-day blocks from `fromDate`; a trailing partial block is dropped. */
export function weekSlices(visits: Visit[], fromDate: string, toDate: string): WeekSlice[] {
  const byDate = bucketByDate(visits);
  const slices: WeekSlice[] = [];
  const days = Math.max(0, dayCount(fromDate, toDate));
  for (let offset = 0; offset + 7 <= days; offset += 7) {
    const from = addDays(fromDate, offset);
    const to = addDays(from, 6);
    const sliceVisits: Visit[] = [];
    for (let day = 0; day < 7; day++) {
      const list = byDate.get(addDays(from, day));
      if (list) {
        for (const visit of list) {
          sliceVisits.push(visit);
        }
      }
    }
    slices.push({ fromDate: from, toDate: to, visits: sliceVisits });
  }
  return slices;
}

/** Cosine similarity of two vectors; undefined when either is all zero. */
export function similarity(a: number[], b: number[]): number | undefined {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let index = 0; index < Math.min(a.length, b.length); index++) {
    dot += a[index]! * b[index]!;
    normA += a[index]! * a[index]!;
    normB += b[index]! * b[index]!;
  }
  return normA === 0 || normB === 0 ? undefined : dot / Math.sqrt(normA * normB);
}

/** Similarity of each week's hour vector to the previous week's. */
export function weekSimilarities(slices: WeekSlice[]): (number | undefined)[] {
  const vectors = slices.map((slice) => hourVector(slice.visits));
  return vectors.slice(1).map((vector, index) => similarity(vectors[index]!, vector));
}

/** Each week's 24-hour active vector: the shape the similarity compares. */
export function weekShapes(slices: WeekSlice[]): { fromDate: string; hours: number[] }[] {
  return slices.map((slice) => ({ fromDate: slice.fromDate, hours: hourVector(slice.visits) }));
}

export interface EdgePoint {
  date: string;
  /** Minutes since that day's local midnight. */
  firstMin: number;
  lastMin: number;
}

/** First visit start and last visit end per recorded day, as minutes since local midnight. */
export function edgeDrift(visits: Visit[]): EdgePoint[] {
  return [...dayEdges(visits).values()]
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((edge) => {
      const midnight = localMidnight(edge.date).getTime();
      return { date: edge.date, firstMin: (edge.firstStart - midnight) / 60_000, lastMin: (edge.lastEnd - midnight) / 60_000 };
    });
}

/** Share of active ms per platform in each week; zeros for an empty week. */
export function platformShareByWeek(slices: WeekSlice[]): { fromDate: string; shares: PlatformValues }[] {
  return slices.map((slice) => {
    const totals: PlatformValues = { youtube: 0, instagram: 0, facebook: 0 };
    for (const visit of slice.visits) {
      totals[visit.platform] += visit.activeMs;
    }
    const sum = PLATFORMS.reduce((acc, platform) => acc + totals[platform], 0);
    const shares: PlatformValues = { youtube: 0, instagram: 0, facebook: 0 };
    if (sum > 0) {
      for (const platform of PLATFORMS) {
        shares[platform] = totals[platform] / sum;
      }
    }
    return { fromDate: slice.fromDate, shares };
  });
}

export interface DosePoint {
  date: string;
  totalMs: number;
  /** First visit of the next day, minutes since its midnight. */
  nextFirstMin: number;
}

/** `(day total, next day's first visit)` pairs for consecutive recorded days. */
export function doseLag(visits: Visit[]): DosePoint[] {
  const edges = dayEdges(visits);
  const totalsByDate = new Map<string, number>();
  for (const visit of visits) {
    const date = localDateKey(visit.startedAt);
    totalsByDate.set(date, (totalsByDate.get(date) ?? 0) + visit.activeMs);
  }
  const points: DosePoint[] = [];
  for (const date of edges.keys()) {
    const next = edges.get(addDays(date, 1));
    if (!next) {
      continue;
    }
    const totalMs = totalsByDate.get(date) ?? 0;
    points.push({ date, totalMs, nextFirstMin: (next.firstStart - localMidnight(next.date).getTime()) / 60_000 });
  }
  return points.sort((a, b) => (a.date < b.date ? -1 : 1));
}

/** Spearman rank correlation of two equal-length series; undefined under 5 pairs or a flat series. */
export function rankCorrelation(xs: number[], ys: number[]): number | undefined {
  const n = Math.min(xs.length, ys.length);
  if (n < 5) {
    return undefined;
  }
  const ranks = (values: number[]): number[] => {
    const order = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
    const out = new Array<number>(values.length).fill(0);
    let i = 0;
    while (i < order.length) {
      let j = i;
      while (j + 1 < order.length && order[j + 1]!.value === order[i]!.value) j += 1;
      const rank = (i + j) / 2 + 1;
      for (let k = i; k <= j; k++) out[order[k]!.index] = rank;
      i = j + 1;
    }
    return out;
  };
  const rx = ranks(xs.slice(0, n));
  const ry = ranks(ys.slice(0, n));
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const mx = mean(rx);
  const my = mean(ry);
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let k = 0; k < n; k++) {
    num += (rx[k]! - mx) * (ry[k]! - my);
    dx += (rx[k]! - mx) ** 2;
    dy += (ry[k]! - my) ** 2;
  }
  return dx === 0 || dy === 0 ? undefined : num / Math.sqrt(dx * dy);
}

export interface Trend {
  /** Change per step along the index. */
  slope: number;
  intercept: number;
  /** Fitted value at the first and last index, for drawing. */
  from: number;
  to: number;
  points: number;
}

/** Least-squares line through the defined values by index; undefined under 3 points. */
export function linearTrend(values: (number | undefined)[]): Trend | undefined {
  const pairs = values.flatMap((value, index) => (value === undefined ? [] : [[index, value] as const]));
  if (pairs.length < 3) {
    return undefined;
  }
  const n = pairs.length;
  const mx = pairs.reduce((sum, [x]) => sum + x, 0) / n;
  const my = pairs.reduce((sum, [, y]) => sum + y, 0) / n;
  let num = 0;
  let den = 0;
  for (const [x, y] of pairs) {
    num += (x - mx) * (y - my);
    den += (x - mx) ** 2;
  }
  const slope = den === 0 ? 0 : num / den;
  const intercept = my - slope * mx;
  const last = values.length - 1;
  return { slope, intercept, from: intercept, to: intercept + slope * last, points: n };
}

/** Least-squares line of `y` on actual `x` coordinates; undefined under 3 points or zero x spread. */
export function linearTrendXY(points: readonly { x: number; y: number }[]): Trend | undefined {
  if (points.length < 3) {
    return undefined;
  }
  const n = points.length;
  const mx = points.reduce((sum, point) => sum + point.x, 0) / n;
  const my = points.reduce((sum, point) => sum + point.y, 0) / n;
  let num = 0;
  let den = 0;
  let minX = points[0]!.x;
  let maxX = points[0]!.x;
  for (const point of points) {
    num += (point.x - mx) * (point.y - my);
    den += (point.x - mx) ** 2;
    if (point.x < minX) {
      minX = point.x;
    }
    if (point.x > maxX) {
      maxX = point.x;
    }
  }
  if (den === 0) {
    return undefined;
  }
  const slope = num / den;
  const intercept = my - slope * mx;
  return { slope, intercept, from: intercept + slope * minX, to: intercept + slope * maxX, points: n };
}

/** Centred rolling median over `window` defined values; undefined where the centre is undefined. */
export function rollingMedian(values: (number | undefined)[], window: number): (number | undefined)[] {
  const half = Math.floor(window / 2);
  return values.map((value, index) => {
    if (value === undefined) {
      return undefined;
    }
    const slice = values.slice(Math.max(0, index - half), index + half + 1).filter((entry): entry is number => entry !== undefined);
    return median(slice);
  });
}

export interface WeekEdge {
  fromDate: string;
  days: number;
  firstMedian?: number;
  lastMedian?: number;
  /** Median of (last − first) per day: the reel day span. */
  spanMedian?: number;
}

/** Per week: median first and last reel minutes, from the edge points. */
export function weeklyEdges(points: EdgePoint[], slices: WeekSlice[]): WeekEdge[] {
  return slices.map((slice) => {
    const inWeek = points.filter((point) => point.date >= slice.fromDate && point.date <= slice.toDate);
    const edge: WeekEdge = { fromDate: slice.fromDate, days: inWeek.length };
    const first = median(inWeek.map((point) => point.firstMin));
    const last = median(inWeek.map((point) => point.lastMin));
    const span = median(inWeek.map((point) => point.lastMin - point.firstMin));
    if (first !== undefined) {
      edge.firstMedian = first;
    }
    if (last !== undefined) {
      edge.lastMedian = last;
    }
    if (span !== undefined) {
      edge.spanMedian = span;
    }
    return edge;
  });
}
