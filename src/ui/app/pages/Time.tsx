// Time: the calendar, the hour strips with the range's mean as a line, the by-day table in pages,
// weekday totals when the range is long enough.

import { useMemo, useState } from 'react';

import { dayCount, localMidnight } from '../../../shared/time';
import { PLATFORMS } from '../../../shared/visit';
import { platformHours } from '../../analysis/nights';
import { weekdayProfile } from '../../analysis/weeks';
import { Button } from '../../components/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/table';
import { copy } from '../../copy';
import { formatClock, formatDayShort, formatDuration } from '../../format';
import { PLATFORM_BG } from '../../glyphs';
import { cn } from '../../lib/cn';
import { Reveal } from '../../motion';
import { HourAxis, StackedBars } from '../../StackedBars';
import { Calendar } from '../Calendar';
import { Bars } from '../charts';
import { Block } from '../Instrument';
import type { PageProps } from '../router';

const ROW = 'grid grid-cols-[64px_minmax(0,1fr)_80px] items-center gap-x-3 md:grid-cols-[80px_minmax(0,1fr)_96px] md:gap-x-5';
const STRIP = 56;
const PAGE = 7;

export function TimePage({ model, today, route, openDay }: PageProps) {
  const { columns, mean, max, dayMax } = useMemo(() => {
    const cols = model.days.map((day) => platformHours(day.runs.flatMap((run) => run.visits), day.date));
    const totals = cols.map((day) => day.map((column) => PLATFORMS.reduce((sum, platform) => sum + column[platform], 0)));
    const avg = Array.from({ length: 24 }, (_, hour) => totals.reduce((sum, day) => sum + (day[hour] ?? 0), 0) / Math.max(1, totals.length));
    const peakHour = Math.max(0, ...totals.flat());
    const peakDay = Math.max(1, ...model.days.map((row) => row.activeMs));
    return { columns: cols, mean: avg, max: peakHour, dayMax: peakDay };
  }, [model.days]);
  const showWeekdays = dayCount(model.range.fromDate, model.range.toDate) >= 14;
  const weekdayStats = useMemo(() => {
    if (!showWeekdays) {
      return undefined;
    }
    const counts = new Array<number>(7).fill(0);
    for (const day of model.days) {
      const wd = (localMidnight(day.date).getDay() + 6) % 7;
      counts[wd] = (counts[wd] ?? 0) + 1;
    }
    return {
      values: weekdayProfile(model.visits, model.range.fromDate, model.range.toDate),
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((name, index) => `${name} (${counts[index]})`),
    };
  }, [showWeekdays, model.days, model.visits, model.range.fromDate, model.range.toDate]);
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(model.days.length / PAGE));
  const current = Math.min(page, pages - 1);
  const offset = current * PAGE;
  const rows = model.days.slice(offset, offset + PAGE);
  const stripDays = pages > 1 ? rows : model.days;

  return (
    <div className="flex flex-col gap-9">
      <Block title={copy.app.blocks.calendar}>
        <Calendar days={model.days} today={today} selected={route.day} onOpenDay={openDay} />
      </Block>

      <Block title={copy.app.blocks.strips} hint="bars: the day · line: the range's mean per hour" aside={pages > 1 ? `${formatDayShort(rows[0]!.date)} – ${formatDayShort(rows[rows.length - 1]!.date)} · page ${current + 1} of ${pages}` : undefined}>
        <div className="flex flex-col gap-2">
          <div className={ROW}>
            <span className="text-xs text-muted-foreground">mean</span>
            <StackedBars columns={Array.from({ length: 24 }, () => ({ youtube: 0, instagram: 0, facebook: 0 }))} line={mean} height={40} maxValue={max} label="Mean active time per hour over the range" rule={false} className="[&_polyline]:stroke-foreground [&_polyline]:stroke-[1.5]" />
            <span className="text-right font-mono text-xs text-muted-foreground">{formatDuration(mean.reduce((sum, ms) => sum + ms, 0))}</span>
          </div>
          {stripDays.map((day, index) => {
            const dayIndex = pages > 1 ? offset + index : index;
            return (
              <Reveal key={day.date} index={index} className={cn(ROW, 'group rounded-md transition-colors hover:bg-accent/40 motion-reduce:transition-none')}>
                <button type="button" className={cn('cursor-pointer text-left text-sm group-hover:underline', day.date === today ? 'font-medium text-foreground' : 'text-muted-foreground')} onClick={() => openDay(day.date)}>{formatDayShort(day.date)}</button>
                <StackedBars columns={columns[dayIndex]!} line={mean} height={STRIP} maxValue={max} cursorIndex={day.date === today ? new Date().getHours() : undefined} label={`${formatDayShort(day.date)}: ${formatDuration(day.activeMs)}`} className="border-b-border/60" />
                <span className={cn('text-right font-mono text-sm', day.date === today && 'font-medium')}>{formatDuration(day.activeMs)}</span>
              </Reveal>
            );
          })}
          <div className={cn(ROW, '-mt-1')}><span /><HourAxis /><span /></div>
        </div>
      </Block>

      <Block title={copy.app.blocks.byDay} hint={copy.review.byDay}>
        <div className="flex flex-col gap-2">
          {pages > 1 ? (
            <div className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
              <Button size="icon" aria-label={copy.review.records.previousPage} disabled={current === 0} onClick={() => setPage(current - 1)}>‹</Button>
              <span className="font-mono">{current + 1} / {pages}</span>
              <Button size="icon" aria-label={copy.review.records.nextPage} disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>›</Button>
            </div>
          ) : null}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[96px]">{copy.review.byDayColumns.day}</TableHead>
                <TableHead>{copy.review.byDayColumns.platforms}</TableHead>
                <TableHead className="w-[80px] text-right">{copy.review.byDayColumns.runs}</TableHead>
                <TableHead className="w-[90px] text-right">{copy.review.byDayColumns.first}</TableHead>
                <TableHead className="w-[90px] text-right">{copy.review.byDayColumns.last}</TableHead>
                <TableHead className="w-[120px] text-right">{copy.review.byDayColumns.longest}</TableHead>
                <TableHead className="w-[110px] text-right">{copy.review.byDayColumns.active}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((day) => {
                const total = PLATFORMS.reduce((sum, platform) => sum + day.platforms[platform], 0);
                return (
                  <TableRow key={day.date} className="cursor-pointer" onClick={() => openDay(day.date)}>
                    <TableCell className={day.date === today ? 'font-medium' : undefined}>{formatDayShort(day.date)}</TableCell>
                    <TableCell>
                      <span className="flex h-2.5 w-full max-w-[420px] overflow-hidden rounded-sm bg-accent" aria-hidden="true">
                        {PLATFORMS.map((platform) => <span key={platform} className={PLATFORM_BG[platform]} style={{ width: total > 0 && max > 0 ? `${(day.platforms[platform] / dayMax) * 100}%` : '0%' }} />)}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono">{day.runs.length}</TableCell>
                    <TableCell className="text-right font-mono">{day.first === undefined ? copy.popup.tiles.dash : formatClock(day.first)}</TableCell>
                    <TableCell className="text-right font-mono">{day.last === undefined ? copy.popup.tiles.dash : formatClock(day.last)}</TableCell>
                    <TableCell className="text-right font-mono">{day.longest ? formatDuration(day.longest.activeMs) : copy.popup.tiles.dash}</TableCell>
                    <TableCell className="text-right font-mono">{formatDuration(day.activeMs)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Block>

      {weekdayStats ? (
        <Block title={copy.app.blocks.weekdays} hint={copy.app.weekdayLabel.toLowerCase()} aside={`${model.days.length} days`}>
          <Bars
            values={weekdayStats.values}
            labels={weekdayStats.labels}
            format={formatDuration}
            height={240}
            area
            mean
          />
        </Block>
      ) : null}
    </div>
  );
}
