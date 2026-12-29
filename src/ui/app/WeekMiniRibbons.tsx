// 7-day stacked mini-ribbons with optional Day Marker indicators (headache / low-energy / travel / deadline).

import type { DayMarkers } from '../../shared/mirror';
import { localMidnight } from '../../shared/time';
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

export function WeekMiniRibbons({ days, selectedDate, markers, onSelectDate, height = 84 }: WeekMiniRibbonsProps) {
  const maxMs = Math.max(1, ...days.map((day) => day.totalMs));
  return (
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
                <span className="flex w-full flex-col-reverse gap-[2px] overflow-hidden" style={{ height: barH }}>
                  {day.sittings.map((sitting) => (
                    <span
                      key={sitting.run.id}
                      style={{ flex: `${Math.max(0.06, sitting.run.activeMs / Math.max(1, day.totalMs))} 1 0%` }}
                      className={cn(
                        'block w-full',
                        sitting.isDeepPull ? 'bg-pull-watched' : active ? 'bg-watched' : 'bg-muted-foreground/60',
                        sitting.pastWindDown && 'border-t-2 border-bedtime',
                      )}
                    />
                  ))}
                </span>
              ) : (
                <span className="block h-[2px] w-full bg-border" />
              )}
            </span>
            <span className={cn('mt-1.5 flex items-center gap-1 font-mono text-xs', active ? 'font-medium text-foreground' : 'text-muted-foreground')}>
              <span>{weekday}</span>
              {marker ? <span className="inline-block h-1.5 w-1.5 rounded-full border border-muted-foreground" title={marker} aria-label={marker} /> : null}
            </span>
            <span className={cn('block font-mono text-[11px]', active ? 'text-foreground' : 'text-muted-foreground')}>{day.totalMs > 0 ? formatDuration(day.totalMs) : '0m'}</span>
            <span className={cn('mt-1 block h-[2px] w-full', active ? 'bg-foreground' : 'bg-transparent')} aria-hidden="true" />
          </>
        );
        return onSelectDate ? (
          <button key={day.date} type="button" onClick={() => onSelectDate(day.date)} aria-pressed={active} className="flex cursor-pointer flex-col text-left outline-none transition-opacity duration-150 hover:opacity-100 motion-reduce:transition-none">
            {inner}
          </button>
        ) : (
          <div key={day.date} className="flex flex-col text-left">{inner}</div>
        );
      })}
    </div>
  );
}
