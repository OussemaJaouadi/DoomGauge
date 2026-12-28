// Every run of the range on a 24-hour line per day: wall time as length, platforms as segments,
// the ending as a mark, a rebound as an arc, the night window as a band.

import { useState, type CSSProperties } from 'react';

import { localMidnight } from '../../shared/time';
import { PLATFORMS } from '../../shared/visit';
import { platformActive, type Run } from '../analysis/runs';
import { copy } from '../copy';
import { formatDayShort, formatDuration } from '../format';
import { Button } from '../components/button';
import { PLATFORM_BG, Swatch } from '../glyphs';
import { cn } from '../lib/cn';
import { Grow, Reveal } from '../motion';
import { HourAxis } from '../StackedBars';
import type { DayRunRow } from './model';

const DAY_MS = 24 * 3_600_000;
const MIN_ARC_PERCENT = 0.8;
const PAGE = 7;

function percentOfDay(instant: number, date: string): number {
  return Math.min(100, Math.max(0, ((instant - localMidnight(date).getTime()) / DAY_MS) * 100));
}

const END_MARK: Record<'full' | 'skip' | 'skim' | 'open', string> = {
  full: 'rounded-full bg-foreground',
  skip: 'rounded-full border-[1.5px] border-foreground',
  skim: 'bg-muted-foreground',
  open: 'rounded-full border-[1.5px] border-dashed border-muted-foreground',
};

export function endMarkKind(run: Run): keyof typeof END_MARK {
  if (run.ending === 'full' || run.ending === 'loop') return 'full';
  if (run.ending === 'skip') return 'skip';
  if (run.ending === 'open' || run.ending === 'interrupted') return 'open';
  return 'skim';
}

export function EndMark({ kind, className, style }: { kind: keyof typeof END_MARK; className?: string; style?: CSSProperties }) {
  return <span className={cn('box-border size-2', END_MARK[kind], className)} style={style} aria-hidden="true" />;
}

export function RunBar({ run, date, index = 0 }: { run: Run; date: string; index?: number }) {
  const left = percentOfDay(run.start, date);
  const right = percentOfDay(run.end, date);
  const width = Math.max(0.6, right - left);
  const active = platformActive(run.visits);
  const total = PLATFORMS.reduce((sum, platform) => sum + active[platform], 0);
  return (
    <>
      <Grow axis="x" index={index} className="absolute top-1/2 flex h-3 -translate-y-1/2 overflow-hidden" style={{ left: `${left}%`, width: `${width}%` }} title={`${formatDuration(run.activeMs)} · ${copy.classes[run.ending]}`}>
        {PLATFORMS.filter((platform) => active[platform] > 0).map((platform) => (
          <span key={platform} className={cn('block h-full', PLATFORM_BG[platform])} style={{ flexGrow: total > 0 ? active[platform] / total : 1 }} />
        ))}
      </Grow>
      <EndMark kind={endMarkKind(run)} className="absolute top-1/2 -translate-y-1/2" style={{ left: `calc(${left + width}% + 4px)` }} />
    </>
  );
}

function ReboundArc({ from, to, date }: { from: Run; to: Run; date: string }) {
  const left = percentOfDay(from.end, date);
  const right = percentOfDay(to.start, date);
  if (right - left < MIN_ARC_PERCENT) return null;
  return (
    <svg className="absolute top-0.5 h-2.5 overflow-visible" style={{ left: `${left}%`, width: `${right - left}%` }} viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 10 Q50 -8 100 10" fill="none" stroke="var(--run)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function NightBands() {
  return (
    <>
      <span className="absolute inset-y-0 left-0 w-1/4 bg-night-tint" aria-hidden="true" />
      <span className="absolute inset-y-0 left-3/4 w-1/4 bg-night-tint" aria-hidden="true" />
    </>
  );
}

const ROW = 'grid grid-cols-[56px_minmax(0,1fr)_96px] items-center gap-x-2 md:grid-cols-[72px_minmax(0,1fr)_120px] md:gap-x-4';

export function RunsTimeline({ days, today, onOpenDay }: { days: DayRunRow[]; today: string; onOpenDay: (date: string) => void }) {
  const pages = Math.max(1, Math.ceil(days.length / PAGE));
  const [page, setPage] = useState(pages - 1);
  const current = Math.min(page, pages - 1);
  const shown = pages > 1 ? days.slice(current * PAGE, (current + 1) * PAGE) : days;
  return (
    <div className="flex flex-col gap-1.5" role="img" aria-label={copy.review.runsLabel}>
      {pages > 1 ? (
        <div className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
          <Button size="icon" aria-label={copy.review.records.previousPage} disabled={current === 0} onClick={() => setPage(current - 1)}>‹</Button>
          <span className="font-mono">{formatDayShort(shown[0]!.date)} – {formatDayShort(shown[shown.length - 1]!.date)} · {current + 1} / {pages}</span>
          <Button size="icon" aria-label={copy.review.records.nextPage} disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>›</Button>
        </div>
      ) : null}
      {shown.map((day, dayIndex) => (
        <Reveal key={day.date} index={dayIndex} className={cn(ROW, 'group rounded-sm transition-colors duration-150 hover:bg-accent/40 motion-reduce:transition-none')}>
          <button
            type="button"
            className={cn('cursor-pointer text-left text-sm underline-offset-4 group-hover:underline', day.date === today ? 'font-medium text-foreground' : 'text-muted-foreground')}
            onClick={() => onOpenDay(day.date)}
            aria-label={copy.review.day.openDay(formatDayShort(day.date))}
          >
            {formatDayShort(day.date)}
          </button>
          <span className="relative block h-11 border-b border-border/60">
            <NightBands />
            {day.runs.map((run, index) => <RunBar key={run.id} run={run} date={day.date} index={dayIndex * 3 + index} />)}
            {day.runs.map((run, index) => {
              const next = day.runs[index + 1];
              return run.rebound && next ? <ReboundArc key={`${run.id}-arc`} from={run} to={next} date={day.date} /> : null;
            })}
          </span>
          <span className={cn('text-right font-mono text-sm', day.date === today && 'font-medium')}>{formatDuration(day.activeMs)}<span className="ml-2 text-xs text-muted-foreground">{day.runs.length}×</span></span>
        </Reveal>
      ))}
      <div className={cn(ROW, '-mt-1')}>
        <span />
        <HourAxis />
        <span />
      </div>
      <p className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><EndMark kind="full" />{copy.review.legend.full}</span>
        <span className="inline-flex items-center gap-1.5"><EndMark kind="skim" />{copy.review.legend.skim}</span>
        <span className="inline-flex items-center gap-1.5"><EndMark kind="skip" />{copy.review.legend.skip}</span>
        <span className="inline-flex items-center gap-1.5"><svg width="18" height="10" viewBox="0 0 18 10" aria-hidden="true"><path d="M1 9 Q9 -2 17 9" fill="none" stroke="var(--run)" strokeWidth="1.5" /></svg>{copy.review.legend.rebound}</span>
        <span className="inline-flex items-center gap-1.5"><Swatch kind="night" />{copy.review.legend.night}</span>
      </p>
    </div>
  );
}
