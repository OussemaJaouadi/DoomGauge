// Active time by hour across the range as ink levels, with the top-3-hours share.

import type { Concentration } from '../analysis/nights';
import type { Recurrence } from '../analysis/recurrence';
import { copy } from '../copy';
import { formatMinutes, formatPercent } from '../format';
import { Swatch } from '../glyphs';
import { INK_BG } from '../glyphs';
import { cn } from '../lib/cn';
import { HourAxis } from '../StackedBars';

const LEVELS = 7;

export function inkLevel(ms: number, max: number): number {
  if (ms <= 0 || max <= 0) return 0;
  return Math.max(1, Math.min(LEVELS, Math.ceil((ms / max) * LEVELS)));
}

export function Density({ hours, concentration, recurrence, onSlot }: { hours: number[]; concentration?: Concentration; recurrence?: Recurrence; onSlot?: (fromMin: number) => void }) {
  const max = Math.max(0, ...hours);
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_260px] md:gap-x-12">
      <div className="flex flex-col gap-1">
        <div className="relative h-2" aria-hidden="true">
          {recurrence?.slots.map((slot) => (
            <span key={slot.fromMin} className="absolute inset-y-0 rounded-sm bg-run opacity-90" style={{ left: `${(slot.fromMin / 1440) * 100}%`, width: `${((slot.toMin - slot.fromMin) / 1440) * 100}%` }} />
          ))}
        </div>
        <div className="hour-grid h-[22px] gap-[3px]" role="img" aria-label={copy.review.densityLabel}>
          {hours.map((ms, hour) => {
            const level = inkLevel(ms, max);
            return <span key={hour} className={cn('block', level === 0 ? 'bg-border' : INK_BG[LEVELS - level])} />;
          })}
        </div>
        <HourAxis />
      </div>
      <div className="flex flex-col gap-2 md:pt-2">
        <span className="text-3xl font-medium leading-none">{concentration ? formatPercent(concentration.share) : copy.popup.tiles.dash}</span>
        <span className="text-sm text-muted-foreground">{concentration ? copy.review.densityTop(formatPercent(concentration.share), concentration.hours.join(', ')) : copy.unknown}</span>
        <span className="mt-1 inline-flex items-center gap-2 text-sm"><Swatch kind="run" />{copy.review.recurrence.title}</span>
        {recurrence === undefined ? <span className="text-sm text-muted-foreground">{copy.review.recurrence.unavailable}</span> : null}
        {recurrence && recurrence.slots.length === 0 ? <span className="text-sm text-muted-foreground">{copy.review.recurrence.none(recurrence.recordedDays)}</span> : null}
        {recurrence?.slots.map((slot) => (
          onSlot
            ? <button key={slot.fromMin} type="button" className="cursor-pointer self-start text-left text-sm hover:underline" onClick={() => onSlot(slot.fromMin)}>{copy.review.recurrence.slot(formatMinutes(slot.fromMin), formatMinutes(slot.toMin), slot.days, recurrence.recordedDays)}</button>
            : <span key={slot.fromMin} className="text-sm">{copy.review.recurrence.slot(formatMinutes(slot.fromMin), formatMinutes(slot.toMin), slot.days, recurrence.recordedDays)}</span>
        ))}
      </div>
    </div>
  );
}
