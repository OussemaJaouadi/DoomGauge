// Hash router for the app (R23). The URL is the whole view: page, range, date, filters, open
// day, open drawer. Pure parse and build functions plus one React hook.

import { useEffect, useState } from 'react';

import { UUID } from '../../shared/messages';
import { isDateKey } from '../../shared/time';
import { isPlatform, type Platform } from '../../shared/visit';
import { parseRules, serializeRules, type FilterRule } from '../analysis/filters';
import type { ReviewModel } from '../review/model';
import type { OpenOn, Settings } from '../settings';

export const PAGES = ['overview', 'time', 'runs', 'nights', 'viewing', 'records', 'trends', 'settings'] as const;
export type Page = (typeof PAGES)[number];
export const RANGE_KINDS = ['day', '7d', '30d', '90d'] as const;
export type AppRangeKind = (typeof RANGE_KINDS)[number];

export interface Route {
  page: Page;
  /** Fixed platform page; undefined for the shared pages. */
  platformPage?: Platform;
  rangeKind: AppRangeKind;
  /** Custom range when both are set; `rangeKind` is ignored then. */
  from?: string;
  to?: string;
  rules: FilterRule[];
  day?: string;
  drawer?: string;
}

export const DEFAULT_ROUTE: Route = { page: 'overview', rangeKind: '7d', rules: [] };

const MAX_DRAWER_LEN = 80;
const DRAWER_PATTERNS = [
  /^(?:runs|gaps|nights|repeats)$/,
  /^returns:(?:5|15|30|\d{1,4})$/,
  /^slot:\d{1,4}$/,
  /^bucket:(?:dur|comp):\d{1,2}$/,
];

function isValidDrawer(value: string | null): value is string {
  if (!value || value.length > MAX_DRAWER_LEN) {
    return false;
  }
  if (value.startsWith('visit:')) {
    return UUID.test(value.slice(6));
  }
  if (value.startsWith('day:')) {
    return isDateKey(value.slice(4));
  }
  return DRAWER_PATTERNS.some((pattern) => pattern.test(value));
}

export interface PageProps {
  model: ReviewModel;
  route: Route;
  today: string;
  settings: Settings;
  openDrawer: (key: string) => void;
  openDay: (date: string) => void;
}

export function parseRoute(hash: string, openOn: OpenOn = 'overview'): Route {
  const [path = '', query = ''] = hash.replace(/^#\/?/, '').split('?');
  const params = new URLSearchParams(query);
  const segments = path.split('/').filter(Boolean);
  const route: Route = { ...DEFAULT_ROUTE, page: openOn, rules: [] };
  if (segments[0] === 'platform' && isPlatform(segments[1])) {
    route.page = 'overview';
    route.platformPage = segments[1];
  } else if ((PAGES as readonly string[]).includes(segments[0] ?? '')) {
    route.page = segments[0] as Page;
  }
  const range = params.get('range') ?? '';
  if ((RANGE_KINDS as readonly string[]).includes(range)) {
    route.rangeKind = range as AppRangeKind;
  } else if (range.includes(',')) {
    const [from, to] = range.split(',');
    if (isDateKey(from) && isDateKey(to) && from <= to) {
      route.from = from;
      route.to = to;
    }
  }
  const to = params.get('to');
  if (isDateKey(to)) {
    route.to = to;
  }
  route.rules = parseRules(params.get('f'));
  const day = params.get('day');
  if (isDateKey(day)) {
    route.day = day;
  }
  const drawer = params.get('drawer');
  if (isValidDrawer(drawer)) {
    route.drawer = drawer;
  }
  return route;
}

export function buildHash(route: Route): string {
  const params = new URLSearchParams();
  if (route.from && route.to) {
    params.set('range', `${route.from},${route.to}`);
  } else {
    if (route.rangeKind !== DEFAULT_ROUTE.rangeKind) {
      params.set('range', route.rangeKind);
    }
    if (route.to) {
      params.set('to', route.to);
    }
  }
  if (route.rules.length > 0) {
    params.set('f', serializeRules(route.rules));
  }
  if (route.day) {
    params.set('day', route.day);
  }
  if (route.drawer) {
    params.set('drawer', route.drawer);
  }
  const path = route.platformPage ? `platform/${route.platformPage}` : route.page;
  const query = params.toString();
  return `#/${path}${query ? `?${query}` : ''}`;
}

function currentHash(): string {
  return typeof location === 'undefined' ? '' : location.hash;
}

export function navigate(next: Route): void {
  const hash = buildHash(next);
  if (typeof location !== 'undefined' && location.hash !== hash) {
    location.hash = hash;
  }
}

/** Current route, updated on every hash change. */
export function useRoute(openOn: OpenOn): Route {
  const [route, setRoute] = useState(() => parseRoute(currentHash(), openOn));
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(currentHash(), openOn));
    onChange();
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, [openOn]);
  return route;
}
