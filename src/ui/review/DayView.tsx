// One day: the hour strip with runs numbered, then one table per run.

import { PLATFORMS } from '../../shared/visit';
import { attention, classify, completion } from '../analysis/classify';
import { platformHours } from '../analysis/nights';
import { gapMedian, type Run } from '../analysis/runs';
import { Button } from '../components/button';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '../components/table';
import { copy } from '../copy';
import { formatClock, formatDateLong, formatDuration, formatTimes } from '../format';
import { Swatch } from '../glyphs';
import { cn } from '../lib/cn';
import { HourAxis, StackedBars } from '../StackedBars';
import type { DayRunRow } from './model';
import { NightBands } from './RunsTimeline';

const STRIP_HEIGHT = 56;

function RunTable({ run, index, repeatIds }: { run: Run; index: number; repeatIds: Set<string> }) {
  const columns = copy.review.day.columns;
  return (
    <Table>
      <TableCaption className="flex flex-wrap items-baseline gap-x-4">
        <span className="inline-flex items-center gap-2 font-medium"><Swatch kind="run" />{copy.review.day.runTitle(index)}</span>
        <span className="text-muted-foreground">{copy.review.day.runSub(formatClock(run.start), formatClock(run.end), formatDuration(run.activeMs), formatDuration(run.wallMs), run.visits.length)}</span>
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{columns.start}</TableHead>
          <TableHead>{columns.platform}</TableHead>
          <TableHead>{columns.reel}</TableHead>
          <TableHead className="text-right">{columns.active}</TableHead>
          <TableHead className="text-right">{columns.video}</TableHead>
          <TableHead className="text-right">{columns.watched}</TableHead>
          <TableHead className="text-right">{columns.end}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {run.visits.map((visit) => {
          const cls = classify(visit);
          const ratio = completion(visit);
          return (
            <TableRow key={visit.id}>
              <TableCell>{formatClock(visit.startedAt)}</TableCell>
              <TableCell><span className="inline-flex items-center gap-2"><Swatch kind={visit.platform} />{copy.platforms[visit.platform]}</span></TableCell>
              <TableCell className="text-muted-foreground"><span className="inline-flex items-center gap-2">{visit.reelId ?? copy.popup.tiles.dash}{repeatIds.has(visit.id) ? <span className="rounded-sm border px-1 text-xs uppercase tracking-wide text-foreground">{copy.review.records.repeat}</span> : null}</span></TableCell>
              <TableCell className="text-right">{formatDuration(visit.activeMs)}</TableCell>
              <TableCell className="text-right">{visit.videoMs === undefined ? copy.popup.tiles.dash : formatDuration(visit.videoMs)}</TableCell>
              <TableCell className="text-right">{ratio === undefined ? copy.popup.tiles.dash : formatTimes(ratio)}</TableCell>
              <TableCell className={cn('text-right', (cls === 'skip' || cls === 'interrupted') && 'text-muted-foreground')} title={`${copy.popup.dialogs.attention} ${attention(visit).toFixed(2)}`}>{copy.classes[cls]}</TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

export function DayView({ day, repeatIds, onBack }: { day: DayRunRow; repeatIds: Set<string>; onBack: () => void }) {
  const columns = platformHours(day.runs.flatMap((run) => run.visits), day.date);
  const max = Math.max(0, ...columns.map((column) => PLATFORMS.reduce((sum, platform) => sum + column[platform], 0)));
  const gap = gapMedian(day.runs);
  const interrupted = day.runs.flatMap((run) => run.visits).filter((visit) => visit.status === 'interrupted').length;
  return (
    <section className="flex flex-col gap-4 animate-in fade-in-0 duration-150 motion-reduce:animate-none">
      <div className="flex items-center gap-4">
        <Button onClick={onBack}>‹ {copy.review.day.back}</Button>
        <span className="text-base font-medium">{formatDateLong(day.date)}</span>
      </div>
      <div className="flex flex-col gap-1">
        <div className="relative"><NightBands /><StackedBars columns={columns} height={STRIP_HEIGHT} maxValue={max} label={copy.ribbonLabel} /></div>
        <div className="relative h-4 text-xs font-medium text-run" aria-hidden="true">
          {day.runs.map((run, index) => {
            const start = new Date(run.start);
            return <span key={run.id} className="absolute border-t-2 border-run pt-0.5" style={{ left: `${((start.getHours() + start.getMinutes() / 60) / 24) * 100}%` }}>{index + 1}</span>;
          })}
        </div>
        <HourAxis />
      </div>
      <p className="text-xs text-muted-foreground">
        {copy.review.day.summary(day.runs.length, day.visits, formatDuration(day.activeMs), interrupted, gap === undefined ? copy.unknown : formatDuration(gap))}
      </p>
      {day.runs.map((run, index) => <RunTable key={run.id} run={run} index={index + 1} repeatIds={repeatIds} />)}
      <p className="text-xs text-muted-foreground">{copy.review.day.note}</p>
    </section>
  );
}
