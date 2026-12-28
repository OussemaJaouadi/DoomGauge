// Calendar of the range: month by month, seven columns, one round cell per day shaded by active
// time with its platform split underneath. Today has a dot, the open day a ring. Opens a day.

import { localMidnight } from '../../shared/time';
import { PLATFORMS } from '../../shared/visit';
import { copy } from '../copy';
import { formatDuration } from '../format';
import { INK_BG, PLATFORM_BG } from '../glyphs';
import { cn } from '../lib/cn';
import { inkLevel } from '../review/Density';
import type { DayRunRow } from '../review/model';

const LEVELS = 7;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface CalendarProps {
  days: DayRunRow[];
  today: string;
  selected?: string;
  onOpenDay: (date: string) => void;
}

function monthKey(date: string): string {
  return date.slice(0, 7);
}

export function Calendar({ days, today, selected, onOpenDay }: CalendarProps) {
  const max = Math.max(0, ...days.map((day) => day.activeMs));
  const byMonth = new Map<string, DayRunRow[]>();
  for (const day of days) {
    const key = monthKey(day.date);
    const list = byMonth.get(key);
    if (list) {
      list.push(day);
    } else {
      byMonth.set(key, [day]);
    }
  }
  const months = [...byMonth.entries()];
  return (
    <div className={cn('grid gap-6', months.length > 1 ? 'grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3' : 'grid-cols-1')}>
      {months.map(([month, inMonth]) => {
        const first = inMonth[0]!;
        const lead = (localMidnight(first.date).getDay() + 6) % 7;
        const monthDate = localMidnight(first.date);
        return (
          <section key={month} className="flex flex-col gap-3 animate-in fade-in-0 duration-200 motion-reduce:animate-none">
            <div className="flex items-baseline gap-3">
              <span className="text-2xl font-semibold tracking-tight">{MONTHS[monthDate.getMonth()]}</span>
              <span className="font-mono text-xs text-muted-foreground">{monthDate.getFullYear()} · {inMonth.length} days · {formatDuration(inMonth.reduce((sum, day) => sum + day.activeMs, 0))}</span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-center text-xs text-muted-foreground" aria-hidden="true">
              {WEEKDAYS.map((name) => <span key={name}>{name}</span>)}
            </div>
            <div className="grid grid-cols-7 gap-1.5" role="group" aria-label={copy.app.calendarLabel}>
              {Array.from({ length: lead }, (_, index) => <span key={`lead-${index}`} />)}
              {inMonth.map((day) => {
                const level = inkLevel(day.activeMs, max);
                const dark = level >= 4;
                const total = PLATFORMS.reduce((sum, platform) => sum + day.platforms[platform], 0);
                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => onOpenDay(day.date)}
                    title={`${day.date} · ${formatDuration(day.activeMs)} · ${day.runs.length} sessions`}
                    className={cn(
                      'relative flex h-16 cursor-pointer flex-col justify-between rounded-xl px-2.5 py-2 text-left outline-none transition-transform duration-150 hover:scale-[1.03] active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
                      level === 0 ? 'bg-accent/50 text-muted-foreground' : cn(INK_BG[LEVELS - level], dark ? 'text-background' : 'text-foreground'),
                      selected === day.date && 'ring-2 ring-run',
                    )}
                  >
                    <span className="flex items-center justify-between">
                      <span className="font-mono text-sm font-medium leading-none">{Number(day.date.slice(8))}</span>
                      {day.date === today ? <span className="size-1.5 rounded-full bg-run" aria-hidden="true" /> : null}
                    </span>
                    <span className="flex flex-col gap-1">
                      <span className="font-mono text-xs leading-none">{day.activeMs > 0 ? formatDuration(day.activeMs) : ''}</span>
                      <span className="flex h-1 overflow-hidden rounded-full" aria-hidden="true">
                        {total > 0 ? PLATFORMS.map((platform) => <span key={platform} className={PLATFORM_BG[platform]} style={{ width: `${(day.platforms[platform] / total) * 100}%` }} />) : null}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
