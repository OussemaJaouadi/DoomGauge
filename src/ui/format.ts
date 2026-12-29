// The only formatters. Durations keep a stable width within each tier so columns do not jitter.

import { localMidnight } from '../shared/time';

const LOCALE = 'en-GB';
const COUNT_FMT = new Intl.NumberFormat(LOCALE);
const DATE_LONG_FMT = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
const DAY_SHORT_FMT = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric' });
const WEEKDAY_SHORT_FMT = new Intl.DateTimeFormat(LOCALE, { weekday: 'short' });
const DAY_MONTH_FMT = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long' });
const DAY_ONLY_FMT = new Intl.DateTimeFormat(LOCALE, { day: 'numeric' });

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** `0s`, `48s`, `12m 05s`, `1h 03m`. */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}h ${pad(minutes)}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${pad(seconds)}s`;
  }
  return `${seconds}s`;
}

export function formatCount(value: number): string {
  return COUNT_FMT.format(value);
}

/** `Sunday 18 October` */
export function formatDateLong(dateKey: string): string {
  return DATE_LONG_FMT.format(localMidnight(dateKey));
}

/** `Sun 18` */
export function formatDayShort(dateKey: string): string {
  return DAY_SHORT_FMT.format(localMidnight(dateKey));
}

/** `Sun` */
export function formatWeekdayShort(dateKey: string): string {
  return WEEKDAY_SHORT_FMT.format(localMidnight(dateKey));
}

/** `12 to 18 October`, or `28 September to 4 October` across months. */
export function formatRangeLabel(fromKey: string, toKey: string): string {
  if (fromKey === toKey) {
    return formatDateLong(fromKey);
  }
  const from = localMidnight(fromKey);
  const to = localMidnight(toKey);
  const sameMonth = from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear();
  const start = sameMonth ? DAY_ONLY_FMT.format(from) : DAY_MONTH_FMT.format(from);
  return `${start} to ${DAY_MONTH_FMT.format(to)}`;
}

/** `14:32` */
export function formatClock(instant: number): string {
  const date = new Date(instant);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** `0.74`, for ratios that live in 0..1 or thereabouts. */
export function formatRatio(value: number, digits = 2): string {
  return value.toFixed(digits);
}

/** `1.4×`, for completion; `3.0×` keeps one decimal so columns stay aligned. */
export function formatTimes(value: number): string {
  return `${value.toFixed(1)}×`;
}

/** `58%`, rounded. */
export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** `2.1`, visits per minute. */
export function formatRate(value: number): string {
  return value.toFixed(1);
}

/** `08:20` from minutes since midnight; wraps past 24 h. */
export function formatMinutes(minutes: number): string {
  const total = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/** `06:00`, `24:00`, `25:30`: clock labels for an axis, no wrap. */
export function formatAxisClock(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}
