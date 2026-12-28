// Clean 4-view hash router for the Weight Canvas app: Today, Sittings, Trends, Settings.

import { useEffect, useState } from 'react';

import { isDateKey } from '../../shared/time';
import { isPlatform, type Platform } from '../../shared/visit';
import type { OpenOn } from '../settings';

export const PAGES = ['today', 'sittings', 'trends', 'settings'] as const;
export type Page = (typeof PAGES)[number];
export const RANGE_KINDS = ['day', '7d', '30d', '90d'] as const;
export type AppRangeKind = (typeof RANGE_KINDS)[number];

export interface Route {
  page: Page;
  date?: string;
  rangeKind: AppRangeKind;
  platform?: Platform;
}

export const DEFAULT_ROUTE: Route = { page: 'today', rangeKind: '7d' };

export function parseRoute(hash: string, openOn: OpenOn = 'today'): Route {
  const [path = '', query = ''] = hash.replace(/^#\/?/, '').split('?');
  const params = new URLSearchParams(query);
  const segments = path.split('/').filter(Boolean);
  const route: Route = { page: openOn, rangeKind: '7d' };
  if ((PAGES as readonly string[]).includes(segments[0] ?? '')) {
    route.page = segments[0] as Page;
  }
  const date = params.get('date');
  if (isDateKey(date)) {
    route.date = date;
  }
  const range = params.get('range');
  if (range && (RANGE_KINDS as readonly string[]).includes(range)) {
    route.rangeKind = range as AppRangeKind;
  }
  const platform = params.get('platform');
  if (isPlatform(platform)) {
    route.platform = platform;
  }
  return route;
}

export function buildHash(route: Route): string {
  const params = new URLSearchParams();
  if (route.date) {
    params.set('date', route.date);
  }
  if (route.page === 'sittings' && route.rangeKind !== '7d') {
    params.set('range', route.rangeKind);
  }
  if (route.platform) {
    params.set('platform', route.platform);
  }
  const query = params.toString();
  return `#/${route.page}${query ? `?${query}` : ''}`;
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
