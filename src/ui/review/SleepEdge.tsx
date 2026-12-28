// One line per night: last reel, the offline window, first reel next morning. 18:00 to 12:00.

import { localMidnight } from '../../shared/time';
import type { OfflineWindow } from '../analysis/nights';
import { copy } from '../copy';
import { formatDayShort, formatDuration } from '../format';
import { WITNESSED_SHARE } from '../analysis/coverage';
import { Grow, Reveal } from '../motion';

const TRACK_START_H = 18;
const TRACK_HOURS = 18;

function percentOnTrack(instant: number, fromDate: string): number {
  const start = localMidnight(fromDate).getTime() + TRACK_START_H * 3_600_000;
  return Math.min(100, Math.max(0, ((instant - start) / (TRACK_HOURS * 3_600_000)) * 100));
}

const ROW = 'grid grid-cols-[90px_minmax(0,1fr)] items-center gap-x-3 md:grid-cols-[110px_minmax(0,1fr)] md:gap-x-4';

export function SleepEdge({ nights, median }: { nights: OfflineWindow[]; median?: number }) {
  return (
    <div className="flex flex-col gap-1" role="img" aria-label={copy.review.sleepLabel}>
      {nights.map((night, index) => {
        const a = night.last ? percentOnTrack(night.last.lastEnd, night.fromDate) : undefined;
        const b = night.first ? percentOnTrack(night.first.firstStart, night.fromDate) : undefined;
        return (
          <Reveal key={night.fromDate} index={index} className={ROW}>
            <span className="text-sm text-muted-foreground">{formatDayShort(night.fromDate)} → {formatDayShort(night.toDate)}</span>
            <span className="relative block h-[30px] border-b">
              <span className="absolute inset-y-0 left-0 bg-night-tint" style={{ width: `${(12 / TRACK_HOURS) * 100}%` }} aria-hidden="true" />
              {a !== undefined && b !== undefined && night.ms !== undefined ? (
                <>
                  <Grow axis="x" index={index} className="absolute top-[14px] block h-0.5 bg-ink-4" style={{ left: `${a}%`, width: `${Math.max(0, b - a)}%` }} />
                  <span className="absolute -top-0.5 -translate-x-1/2 whitespace-nowrap text-xs" style={{ left: `${(a + b) / 2}%` }}>{formatDuration(night.ms)}{night.witnessed !== undefined && night.witnessed < WITNESSED_SHARE ? <span className="text-muted-foreground"> · {copy.app.browserClosed}</span> : null}</span>
                </>
              ) : <span className="absolute left-1/2 top-[7px] -translate-x-1/2 text-xs text-muted-foreground">{copy.unknown}</span>}
              {a !== undefined ? <span className="absolute top-[11px] size-2 -translate-x-1/2 rounded-full bg-run" style={{ left: `${a}%` }} /> : null}
              {b !== undefined ? <span className="absolute top-[11px] size-2 -translate-x-1/2 rounded-full bg-run" style={{ left: `${b}%` }} /> : null}
            </span>
          </Reveal>
        );
      })}
      <div className={ROW} aria-hidden="true">
        <span />
        <span className="relative block h-4 text-xs text-muted-foreground">
          <span className="absolute left-0">18</span>
          <span className="absolute -translate-x-1/2" style={{ left: `${(6 / TRACK_HOURS) * 100}%` }}>0</span>
          <span className="absolute -translate-x-1/2" style={{ left: `${(12 / TRACK_HOURS) * 100}%` }}>6</span>
          <span className="absolute right-0">12</span>
        </span>
      </div>
      <p className="text-xs text-muted-foreground">{median !== undefined ? `${copy.review.sleepMedian(formatDuration(median))} ` : ''}{copy.review.sleepNote}</p>
    </div>
  );
}
