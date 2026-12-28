// The evidence drawer (R23): non-modal, on the right, one rule, one denominator, the rows.

import { useEffect, useState } from 'react';
import { Dialog as DialogPrimitive } from 'radix-ui';

import { localDateKey } from '../../shared/time';
import { PLATFORMS, type Visit } from '../../shared/visit';
import { attention, classify, completion } from '../analysis/classify';
import { platformActive, type Run } from '../analysis/runs';
import { Button } from '../components/button';
import { copy } from '../copy';
import { formatClock, formatDayShort, formatDuration, formatPercent, formatRate, formatTimes } from '../format';
import { Swatch } from '../glyphs';
import { cn } from '../lib/cn';
import { EndMark, endMarkKind } from '../review/RunsTimeline';
import type { Evidence } from './evidence';

const ROW = 'grid items-center gap-x-2 border-t py-1.5 text-xs';
const NUM = 'text-right font-mono';
const DRAWER_PAGE = 50;

function Pager({ total, page, onPage }: { total: number; page: number; onPage: (next: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / DRAWER_PAGE));
  if (pages <= 1) {
    return null;
  }
  const current = Math.min(page, pages - 1);
  return (
    <div className="flex items-center justify-between gap-2 pb-1 text-xs text-muted-foreground">
      <span className="font-mono">{current * DRAWER_PAGE + 1}–{Math.min(total, (current + 1) * DRAWER_PAGE)} / {total}</span>
      <span className="inline-flex items-center gap-1.5">
        <Button size="icon" aria-label={copy.review.records.previousPage} disabled={current === 0} onClick={() => onPage(current - 1)}>‹</Button>
        <span className="font-mono">{current + 1} / {pages}</span>
        <Button size="icon" aria-label={copy.review.records.nextPage} disabled={current >= pages - 1} onClick={() => onPage(current + 1)}>›</Button>
      </span>
    </div>
  );
}

function slicePage<T>(items: T[], page: number): T[] {
  const pages = Math.max(1, Math.ceil(items.length / DRAWER_PAGE));
  const current = Math.min(page, pages - 1);
  return items.slice(current * DRAWER_PAGE, (current + 1) * DRAWER_PAGE);
}

function RunRows({ runs, page, onPage, onDay, onVisit }: { runs: Run[]; page: number; onPage: (next: number) => void; onDay: (date: string) => void; onVisit: (id: string) => void }) {
  return (
    <div className="flex flex-col">
      <Pager total={runs.length} page={page} onPage={onPage} />
      <div className="grid grid-cols-[56px_1fr_56px_40px_64px] gap-x-2 pb-1 text-xs text-muted-foreground"><span>day</span><span>session</span><span className="text-right">active</span><span className="text-right">reels</span><span className="text-right">ended</span></div>
      {slicePage(runs, page).map((run) => {
        const active = platformActive(run.visits);
        return (
          <div key={run.id} className={cn(ROW, 'grid-cols-[56px_1fr_56px_40px_64px]')}>
            <button type="button" className="cursor-pointer text-left text-muted-foreground hover:underline" onClick={() => onDay(run.date)}>{formatDayShort(run.date)}</button>
            <button type="button" className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 text-left hover:underline" onClick={() => onVisit(run.visits[0]!.id)}>
              {PLATFORMS.filter((platform) => active[platform] > 0).map((platform) => <Swatch key={platform} kind={platform} />)}
              <span className="font-mono">{formatClock(run.start)}–{formatClock(run.end)}</span>
            </button>
            <span className={NUM}>{formatDuration(run.activeMs)}</span>
            <span className={NUM}>{run.visits.length}</span>
            <span className="inline-flex items-center justify-end gap-1.5 text-muted-foreground"><EndMark kind={endMarkKind(run)} />{copy.classes[run.ending]}</span>
          </div>
        );
      })}
    </div>
  );
}

function PairRows({ pairs, page, onPage, onDay }: { pairs: { from: Run; to: Run; gapMs: number }[]; page: number; onPage: (next: number) => void; onDay: (date: string) => void }) {
  return (
    <div className="flex flex-col">
      <Pager total={pairs.length} page={page} onPage={onPage} />
      <div className="grid grid-cols-[56px_1fr_56px_1fr_56px] gap-x-2 pb-1 text-xs text-muted-foreground"><span>day</span><span>ended</span><span className="text-center">gap</span><span>back</span><span className="text-right">then</span></div>
      {slicePage(pairs, page).map((pair) => (
        <div key={pair.from.id} className={cn(ROW, 'grid-cols-[56px_1fr_56px_1fr_56px]')}>
          <button type="button" className="cursor-pointer text-left text-muted-foreground hover:underline" onClick={() => onDay(pair.from.date)}>{formatDayShort(pair.from.date)}</button>
          <span className="inline-flex items-center gap-1.5 font-mono"><Swatch kind={pair.from.visits[pair.from.visits.length - 1]!.platform} />{formatClock(pair.from.end)}</span>
          <span className="text-center font-mono text-run">+{formatDuration(pair.gapMs)}</span>
          <span className="inline-flex items-center gap-1.5 font-mono"><Swatch kind={pair.to.firstPlatform} />{formatClock(pair.to.start)}</span>
          <span className={NUM}>{formatDuration(pair.to.activeMs)}</span>
        </div>
      ))}
    </div>
  );
}

function VisitRows({ visits, page, onPage, onVisit }: { visits: Visit[]; page: number; onPage: (next: number) => void; onVisit: (id: string) => void }) {
  return (
    <div className="flex flex-col">
      <Pager total={visits.length} page={page} onPage={onPage} />
      <div className="grid grid-cols-[88px_1fr_56px_48px_64px] gap-x-2 pb-1 text-xs text-muted-foreground"><span>start</span><span>reel</span><span className="text-right">active</span><span className="text-right">watched</span><span className="text-right">class</span></div>
      {slicePage(visits, page).map((visit) => {
        const ratio = completion(visit);
        return (
          <div key={visit.id} className={cn(ROW, 'grid-cols-[88px_1fr_56px_48px_64px]')}>
            <button type="button" className="cursor-pointer text-left font-mono hover:underline" onClick={() => onVisit(visit.id)}>{formatDayShort(localDateKey(visit.startedAt))} {formatClock(visit.startedAt)}</button>
            <span className="inline-flex min-w-0 items-center gap-1.5"><Swatch kind={visit.platform} /><span className="truncate font-mono text-muted-foreground">{visit.reelId ?? copy.popup.tiles.dash}</span></span>
            <span className={NUM}>{formatDuration(visit.activeMs)}</span>
            <span className={NUM}>{ratio === undefined ? copy.popup.tiles.dash : formatTimes(ratio)}</span>
            <span className="text-right text-muted-foreground">{copy.classes[classify(visit)]}</span>
          </div>
        );
      })}
    </div>
  );
}

function VisitDetail({ visit, run, index, onDay }: { visit: Visit; run?: Run; index?: number; onDay: (date: string) => void }) {
  const dwell = Math.max(visit.endedOffset, 1);
  const ratio = completion(visit);
  const facts: [string, string][] = [
    ['Started', `${formatDayShort(localDateKey(visit.startedAt))} ${formatClock(visit.startedAt)}`],
    ['Session', run && index !== undefined ? `visit ${index} of ${run.visits.length} · ${formatClock(run.start)}–${formatClock(run.end)}` : copy.unknown],
    ['Active / dwell', `${formatDuration(visit.activeMs)} / ${formatDuration(visit.endedOffset)} · attention ${attention(visit).toFixed(2)}`],
    ['Video length', visit.videoMs === undefined ? copy.unknown : `${formatDuration(visit.videoMs)} · watched ${ratio === undefined ? '' : formatTimes(ratio)} · ${copy.classes[classify(visit)]}`],
    ['Ended', visit.status === 'completed' ? copy.app.endCause[visit.endCause ?? 'unknown'] : copy.classes[classify(visit)]],
    ['Entry', visit.entry === undefined ? copy.unknown : copy.app.entry[visit.entry]],
    ['Playback', visit.rate === undefined ? copy.unknown : `${formatRate(visit.rate)}× · ${visit.mutedMs ? `${formatPercent(visit.mutedMs / Math.max(1, visit.activeMs))} muted` : 'unmuted'}`],
    ['Passes before', visit.passes === undefined ? copy.unknown : `${visit.passes}`],
    ['Scroll back', visit.back ? 'yes' : visit.rate === undefined ? copy.unknown : 'no'],
    ['Revisions saved', `${visit.revision}`],
  ];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">spans of focused playback on the dwell bar</span>
        <span className="relative block h-3.5 overflow-hidden rounded-sm bg-border">
          {visit.spans.map((span) => <span key={span.from} className={cn('absolute inset-y-0', `bg-${visit.platform}`)} style={{ left: `${(span.from / dwell) * 100}%`, width: `${((span.to - span.from) / dwell) * 100}%` }} />)}
        </span>
        <span className="relative h-3 font-mono text-xs text-muted-foreground"><span className="absolute left-0">0:00</span><span className="absolute right-0">{formatDuration(visit.endedOffset)}</span></span>
      </div>
      <div className="flex flex-col">
        {facts.map(([key, value]) => <div key={key} className="flex justify-between gap-4 border-t py-1.5 text-xs"><span className="text-muted-foreground">{key}</span><span className="text-right font-mono">{value}</span></div>)}
      </div>
      <Button size="sm" className="self-start" onClick={() => onDay(localDateKey(visit.startedAt))}>{copy.app.drawer.openDay}</Button>
    </div>
  );
}

function NightRows({ nights }: { nights: OfflineNight[] }) {
  return (
    <div className="flex flex-col">
      {nights.map((night) => (
        <div key={night.fromDate} className={cn(ROW, 'grid-cols-[1fr_56px_56px_72px]')}>
          <span className="text-muted-foreground">{formatDayShort(night.fromDate)} → {formatDayShort(night.toDate)}</span>
          <span className={NUM}>{night.last ? formatClock(night.last.lastEnd) : copy.popup.tiles.dash}</span>
          <span className={NUM}>{night.first ? formatClock(night.first.firstStart) : copy.popup.tiles.dash}</span>
          <span className={NUM}>{night.ms === undefined ? copy.unknown : formatDuration(night.ms)}</span>
        </div>
      ))}
    </div>
  );
}
type OfflineNight = Extract<Evidence, { kind: 'nights' }>['nights'][number];

interface DrawerProps {
  evidence?: Evidence;
  onClose: () => void;
  onDay: (date: string) => void;
  onVisit: (id: string) => void;
}

export function Drawer({ evidence, onClose, onDay, onVisit }: DrawerProps) {
  const [page, setPage] = useState(0);
  useEffect(() => {
    setPage(0);
  }, [evidence]);
  return (
    <DialogPrimitive.Root open={evidence !== undefined} onOpenChange={(open) => { if (!open) onClose(); }} modal={false}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          className="fixed inset-y-2 right-2 z-40 flex w-[440px] max-w-[calc(100%-16px)] flex-col gap-3.5 overflow-auto rounded-xl border bg-popover p-5 text-popover-foreground shadow-lg outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-right-4 data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right-4 data-[state=closed]:fade-out-0 duration-200 motion-reduce:animate-none"
          onInteractOutside={(event) => event.preventDefault()}
        >
          {evidence ? (
            <>
              <div className="flex items-baseline gap-3">
                <DialogPrimitive.Title className="text-base font-semibold">{evidence.title}</DialogPrimitive.Title>
                <DialogPrimitive.Close asChild><Button size="sm" className="ml-auto">Esc · {copy.app.drawer.close}</Button></DialogPrimitive.Close>
              </div>
              <DialogPrimitive.Description className="text-xs leading-relaxed text-muted-foreground">{evidence.rule}</DialogPrimitive.Description>
              {evidence.denominator ? <p className="font-mono text-xs">{evidence.denominator}</p> : null}
              {evidence.kind === 'runs' ? (evidence.runs.length === 0 ? <p className="text-xs text-muted-foreground">{copy.app.drawer.none}</p> : <RunRows runs={evidence.runs} page={page} onPage={setPage} onDay={onDay} onVisit={onVisit} />) : null}
              {evidence.kind === 'pairs' ? (evidence.pairs.length === 0 ? <p className="text-xs text-muted-foreground">{copy.app.drawer.none}</p> : <PairRows pairs={evidence.pairs} page={page} onPage={setPage} onDay={onDay} />) : null}
              {evidence.kind === 'visits' ? (evidence.visits.length === 0 ? <p className="text-xs text-muted-foreground">{copy.app.drawer.none}</p> : <VisitRows visits={evidence.visits} page={page} onPage={setPage} onVisit={onVisit} />) : null}
              {evidence.kind === 'visit' ? <VisitDetail visit={evidence.visit} run={evidence.run} index={evidence.index} onDay={onDay} /> : null}
              {evidence.kind === 'nights' ? <NightRows nights={evidence.nights} /> : null}
            </>
          ) : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
