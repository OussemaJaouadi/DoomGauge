// Multi-week Trends analysis: recorded days, weekday profile, weekly platform shares,
// first/last reel drift, linear regression, and rolling medians.

import { addDays, dayCount, localDateKey, localMidnight } from '../../shared/time';
import { PLATFORMS, type PlatformValues, type Visit } from '../../shared/visit';
import { median } from './classify';
import { dayEdges } from './nights';

/** Distinct local days with at least one visit. */
export function recordedDays(visits: Visit[]): number {
  const days = new Set<string>();
  for (const visit of visits) days.add(localDateKey(visit.startedAt));
  return days.size;
}

function bucketByDate(visits: Visit[]): Map<string, Visit[]> {
  const byDate = new Map<string, Visit[]>();
  for (const visit of visits) {
    const date = localDateKey(visit.startedAt);
    const list = byDate.get(date);
    if (list) list.push(visit);
    else byDate.set(date, [visit]);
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
      if (list) for (const visit of list) sliceVisits.push(visit);
    }
    slices.push({ fromDate: from, toDate: to, visits: sliceVisits });
  }
  return slices;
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
    for (const visit of slice.visits) totals[visit.platform] += visit.activeMs;
    const sum = PLATFORMS.reduce((acc, platform) => acc + totals[platform], 0);
    const shares: PlatformValues = { youtube: 0, instagram: 0, facebook: 0 };
    if (sum > 0) for (const platform of PLATFORMS) shares[platform] = totals[platform] / sum;
    return { fromDate: slice.fromDate, shares };
  });
}

export interface Trend {
  slope: number;
  intercept: number;
  from: number;
  to: number;
  points: number;
}

/** Least-squares line through defined values by index; undefined under 3 points. */
export function linearTrend(values: (number | undefined)[]): Trend | undefined {
  const pairs = values.flatMap((value, index) => (value === undefined ? [] : [[index, value] as const]));
  if (pairs.length < 3) return undefined;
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
  return { slope, intercept, from: intercept, to: intercept + slope * (values.length - 1), points: n };
}

/** Least-squares line of `y` on actual `x` coordinates; undefined under 3 points or zero x spread. */
export function linearTrendXY(points: readonly { x: number; y: number }[]): Trend | undefined {
  if (points.length < 3) return undefined;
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
    if (point.x < minX) minX = point.x;
    if (point.x > maxX) maxX = point.x;
  }
  if (den === 0) return undefined;
  const slope = num / den;
  const intercept = my - slope * mx;
  return { slope, intercept, from: intercept + slope * minX, to: intercept + slope * maxX, points: n };
}

/** Centred rolling median over `window` defined values; undefined where the centre is undefined. */
export function rollingMedian(values: (number | undefined)[], window: number): (number | undefined)[] {
  const half = Math.floor(window / 2);
  return values.map((value, index) => {
    if (value === undefined) return undefined;
    const slice = values.slice(Math.max(0, index - half), index + half + 1).filter((entry): entry is number => entry !== undefined);
    return median(slice);
  });
}
