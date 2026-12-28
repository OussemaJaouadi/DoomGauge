// Every visit of the range in a table (R18): filter, sort, paginate, all above the rows.

import { useMemo, useState } from 'react';

import { localDateKey } from '../../shared/time';
import { PLATFORMS, type Platform, type Visit } from '../../shared/visit';
import { attention, classify, completion } from '../analysis/classify';
import { DEFAULT_RECORDS_QUERY, PAGE_SIZES, SORT_KEYS, queryRecords, type PageSize, type SortKey } from '../analysis/records';
import { Button } from '../components/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/table';
import { ToggleGroup, ToggleGroupItem } from '../components/toggle-group';
import { copy } from '../copy';
import { formatClock, formatDayShort, formatDuration, formatTimes } from '../format';
import { Swatch } from '../glyphs';
import { cn } from '../lib/cn';

interface RecordsProps {
  visits: Visit[];
  repeatIds: Set<string>;
  onVisit?: (id: string) => void;
}

export function Records({ visits, repeatIds, onVisit }: RecordsProps) {
  const [query, setQuery] = useState(DEFAULT_RECORDS_QUERY);
  const page = useMemo(() => queryRecords(visits, query), [visits, query]);
  const text = copy.review.records;
  const columns = text.columns;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <ToggleGroup type="multiple" value={[...query.platforms]} onValueChange={(next) => setQuery({ ...query, platforms: new Set(next as Platform[]), page: 0 })} aria-label={copy.review.filters.platforms}>
          {PLATFORMS.map((platform) => <ToggleGroupItem key={platform} value={platform} className="gap-2"><Swatch kind={platform} />{copy.platforms[platform]}</ToggleGroupItem>)}
        </ToggleGroup>
        <ToggleGroup type="single" value={query.quickSkipsOnly ? 'on' : ''} onValueChange={(next) => setQuery({ ...query, quickSkipsOnly: next === 'on', page: 0 })} aria-label={text.quickSkipsOnly}>
          <ToggleGroupItem value="on">{text.quickSkipsOnly}</ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup type="single" value={query.sort} onValueChange={(next) => { if (next) setQuery({ ...query, sort: next as SortKey, page: 0 }); }} aria-label={text.sort}>
          {SORT_KEYS.map((key) => <ToggleGroupItem key={key} value={key}>{text.sortKeys[key]}</ToggleGroupItem>)}
        </ToggleGroup>
        <Button size="sm" aria-label={query.descending ? text.direction.desc : text.direction.asc} onClick={() => setQuery({ ...query, descending: !query.descending, page: 0 })}>{query.descending ? '↓' : '↑'}</Button>
        <ToggleGroup type="single" value={String(query.pageSize)} onValueChange={(next) => { if (next) setQuery({ ...query, pageSize: Number(next) as PageSize, page: 0 }); }} aria-label={text.pageSize}>
          {PAGE_SIZES.map((size) => <ToggleGroupItem key={size} value={String(size)}>{size}</ToggleGroupItem>)}
        </ToggleGroup>
        <span className="ml-auto inline-flex items-center gap-2 text-muted-foreground">
          <Button size="icon" aria-label={text.previousPage} disabled={page.page === 0} onClick={() => setQuery({ ...query, page: page.page - 1 })}>‹</Button>
          <span>{text.pageOf(page.page + 1, page.pages, page.total)}</span>
          <Button size="icon" aria-label={text.nextPage} disabled={page.page >= page.pages - 1} onClick={() => setQuery({ ...query, page: page.page + 1 })}>›</Button>
        </span>
      </div>

      {page.total === 0 ? <p className="text-sm text-muted-foreground">{text.empty}</p> : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{columns.start}</TableHead>
              <TableHead>{columns.platform}</TableHead>
              <TableHead>{columns.reel}</TableHead>
              <TableHead className="text-right">{columns.active}</TableHead>
              <TableHead className="text-right">{columns.elapsed}</TableHead>
              <TableHead className="text-right">{columns.video}</TableHead>
              <TableHead className="text-right">{columns.watched}</TableHead>
              <TableHead className="text-right">{columns.end}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {page.rows.map((visit) => {
              const cls = classify(visit);
              const ratio = completion(visit);
              return (
                <TableRow key={visit.id} className={onVisit ? 'cursor-pointer' : undefined} onClick={onVisit ? () => onVisit(visit.id) : undefined}>
                  <TableCell className="whitespace-nowrap">{formatDayShort(localDateKey(visit.startedAt))} {formatClock(visit.startedAt)}</TableCell>
                  <TableCell><span className="inline-flex items-center gap-2"><Swatch kind={visit.platform} />{copy.platforms[visit.platform]}</span></TableCell>
                  <TableCell className="text-muted-foreground">
                    <span className="inline-flex items-center gap-2">{visit.reelId ?? copy.popup.tiles.dash}{repeatIds.has(visit.id) ? <span className="rounded-sm border px-1 text-xs uppercase tracking-wide text-foreground">{text.repeat}</span> : null}</span>
                  </TableCell>
                  <TableCell className="text-right">{formatDuration(visit.activeMs)}</TableCell>
                  <TableCell className="text-right">{formatDuration(visit.endedOffset)}</TableCell>
                  <TableCell className="text-right">{visit.videoMs === undefined ? copy.popup.tiles.dash : formatDuration(visit.videoMs)}</TableCell>
                  <TableCell className="text-right">{ratio === undefined ? copy.popup.tiles.dash : formatTimes(ratio)}</TableCell>
                  <TableCell className={cn('text-right', (cls === 'skip' || cls === 'interrupted') && 'text-muted-foreground')} title={`${copy.popup.dialogs.attention} ${attention(visit).toFixed(2)}`}>{copy.classes[cls]}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
