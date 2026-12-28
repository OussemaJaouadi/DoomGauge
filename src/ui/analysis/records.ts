// Records table mechanics (R18): filter, sort, paginate. Pure, so the table stays a renderer.

import type { Platform, Visit } from '../../shared/visit';
import { classify } from './classify';

export const PAGE_SIZES = [10, 25, 50] as const;
export type PageSize = (typeof PAGE_SIZES)[number];
export const SORT_KEYS = ['start', 'active', 'elapsed'] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export interface RecordsQuery {
  platforms: ReadonlySet<Platform>;
  quickSkipsOnly: boolean;
  sort: SortKey;
  descending: boolean;
  pageSize: PageSize;
  /** Zero-based. */
  page: number;
}

export const DEFAULT_RECORDS_QUERY: RecordsQuery = {
  platforms: new Set(),
  quickSkipsOnly: false,
  sort: 'start',
  descending: true,
  pageSize: 10,
  page: 0,
};

export interface RecordsPage {
  rows: Visit[];
  total: number;
  pages: number;
  page: number;
}

function sortValue(visit: Visit, key: SortKey): number {
  if (key === 'active') return visit.activeMs;
  if (key === 'elapsed') return visit.endedOffset;
  return visit.startedAt;
}

export function queryRecords(visits: Visit[], query: RecordsQuery): RecordsPage {
  const filtered = visits.filter((visit) => {
    if (query.platforms.size > 0 && !query.platforms.has(visit.platform)) return false;
    if (query.quickSkipsOnly && classify(visit) !== 'skip') return false;
    return true;
  });
  const sorted = [...filtered].sort((a, b) => {
    const delta = sortValue(a, query.sort) - sortValue(b, query.sort);
    const tie = delta !== 0 ? delta : a.startedAt - b.startedAt;
    return query.descending ? -tie : tie;
  });
  const pages = Math.max(1, Math.ceil(sorted.length / query.pageSize));
  const page = Math.min(Math.max(0, query.page), pages - 1);
  return { rows: sorted.slice(page * query.pageSize, (page + 1) * query.pageSize), total: sorted.length, pages, page };
}
