// 7-day stacked mini-ribbons with an honestly labeled median reference line and thin late-edge hairlines.

import type { DayMarkers } from '../../shared/mirror';
import { localMidnight } from '../../shared/time';
import { median } from '../analysis/classify';
import type { DayWeight } from '../analysis/weight';
import { formatDuration } from '../format';
import { cn } from '../lib/cn';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface WeekMiniRibbonsProps {
  days: DayWeight[];
  selectedDate: string;
  markers?: DayMarkers;
  onSelectDate?: (date: string) => void;
  height?: number;
}

function formatCompactMin(ms: number): string {
  if (ms <= 0) return '0m';
  const mins = Math.round(ms / 60_000);
  if (mins === 0) return '<1m';
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${h}h` : `${h}h${rem}`;
}

export function WeekMiniRibbons({ days, selectedDate, markers, onSelectDate, height = 84 }: WeekMiniRibbonsProps) {
  const maxMs = Math.max(1, ...days.map((day) => day.totalMs));
  const activeTotals = days.map((d) => d.totalMs).filter((ms) => ms > 0);
  const refMedian = activeTotals.length >= 2 ? median(activeTotals) : undefined;
  const medianPct = refMedian !== undefined && maxMs > 0 ? Math.min(96, Math.max(6, (refMedian / maxMs) * 100)) : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative">
        {medianPct !== undefined ? (
          <div
            className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-muted-foreground/45"
            style={{ top: `${Math.round(height * (1 - medianPct / 100))}px` }}
            title={`Median active day: ${formatDuration(refMedian!)}`}
            aria-hidden="true"
          />
        ) : null}
        <div className="grid grid-cols-7 gap-2" role="group" aria-label="Last seven days proportional weights">
          {days.map((day) => {
            const active = day.date === selectedDate;
            const marker = markers?.[day.date];
            const barH = day.totalMs > 0 ? Math.max(6, Math.round((day.totalMs / maxMs) * height)) : 2;
            const weekday = WEEKDAYS[localMidnight(day.date).getDay()]!;
            const inner = (
              <>
                <span className="flex w-full flex-col justify-end" style={{ height }}>
                  {day.sittings.length > 0 ? (
                    <span className="flex w-full flex-col-reverse gap-[2px] overflow-hidden rounded-[2px]" style={{ height: barH }}>
                      {day.sittings.map((sitting) => (
                        <span
                          key={sitting.run.id}
                          style={{ flex: `${Math.max(0.06, sitting.run.activeMs / Math.max(1, day.totalMs))} 1 0%` }}
                          className={cn(
                            'relative block w-full',
                            sitting.isDeepPull ? 'bg-pull-watched' : active ? 'bg-watched' : 'bg-muted-foreground/55',
                          )}
                        >
                          {sitting.pastWindDown ? <span className="absolute inset-x-0 top-0 h-[1.5px] bg-bedtime" aria-hidden="true" /> : null}
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span className="block h-[2px] w-full bg-border" />
                  )}
                </span>
                <span className={cn('mt-1.5 flex items-center gap-1 font-mono text-[11px]', active ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                  <span>{weekday}</span>
                  {marker ? <span className="inline-block h-1.5 w-1.5 rounded-full bg-pull-watched" title={marker} aria-label={marker} /> : null}
                </span>
                <span className={cn('block whitespace-nowrap font-mono text-[11px]', active ? 'text-foreground' : 'text-muted-foreground')}>
                  {formatCompactMin(day.totalMs)}
                </span>
                <span className={cn('mt-1 block h-[2px] w-full', active ? 'bg-foreground' : 'bg-transparent')} aria-hidden="true" />
              </>
            );
            return onSelectDate ? (
              <button key={day.date} type="button" onClick={() => onSelectDate(day.date)} aria-pressed={active} className="flex cursor-pointer flex-col text-left transition-opacity duration-150 hover:opacity-100 motion-reduce:transition-none">
                {inner}
              </button>
            ) : (
              <div key={day.date} className="flex flex-col text-left">{inner}</div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
