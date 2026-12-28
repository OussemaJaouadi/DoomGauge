// Local-calendar helpers. Days and hours follow the user's clock, including DST changes.

const HOUR_MS = 3_600_000;
const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Local `YYYY-MM-DD` for an instant. */
export function localDateKey(instant: number | Date): string {
  const date = typeof instant === 'number' ? new Date(instant) : instant;
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const match = value.match(DATE_KEY);
  if (!match) {
    return false;
  }
  const parsed = localMidnight(value);
  return localDateKey(parsed) === value;
}

/** Local midnight at the start of the given date key. */
export function localMidnight(dateKey: string): Date {
  const match = dateKey.match(DATE_KEY);
  if (!match) {
    throw new Error(`Invalid date key: ${dateKey}`);
  }
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function addDays(dateKey: string, days: number): string {
  const date = localMidnight(dateKey);
  date.setDate(date.getDate() + days);
  return localDateKey(date);
}

/** Number of calendar days from `fromKey` to `toKey`, inclusive. Negative when reversed. */
export function dayCount(fromKey: string, toKey: string): number {
  const from = localMidnight(fromKey).getTime();
  const to = localMidnight(toKey).getTime();
  return Math.round((to - from) / (24 * HOUR_MS)) + 1;
}

export interface DateRange {
  fromDate: string;
  toDate: string;
}

export interface HourSlice {
  date: string;
  hour: number;
  ms: number;
}

/** Start of the local hour after the one containing `instant`. */
function nextLocalHour(instant: number): number {
  const date = new Date(instant);
  const boundary = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    date.getHours() + 1,
  ).getTime();
  if (boundary <= instant) {
    // Only possible around an ambiguous DST hour; never stall the loop.
    return instant + HOUR_MS;
  }
  return boundary;
}

/** Splits an epoch-ms interval into pieces that each sit inside one local hour. */
export function splitByLocalHour(startMs: number, endMs: number): HourSlice[] {
  const slices: HourSlice[] = [];
  let cursor = startMs;
  while (cursor < endMs) {
    const boundary = Math.min(endMs, nextLocalHour(cursor));
    const at = new Date(cursor);
    slices.push({ date: localDateKey(at), hour: at.getHours(), ms: boundary - cursor });
    cursor = boundary;
  }
  return slices;
}
