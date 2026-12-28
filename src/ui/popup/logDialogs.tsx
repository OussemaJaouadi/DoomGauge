// Dialogs that show the day's records behind a tile: active time, runs, gaps, offline nights.

import { PLATFORMS } from '../../shared/visit';
import { platformHours } from '../analysis/nights';
import { viewing } from '../analysis/viewing';
import { copy } from '../copy';
import { formatClock, formatDayShort, formatDuration, formatRatio } from '../format';
import { DotLine, Swatch } from '../glyphs';
import { cn } from '../lib/cn';
import { NightBands, RunBar } from '../review/RunsTimeline';
import { HourAxis, StackedBars } from '../StackedBars';
import type { PopupModel } from './model';

const STRIP_HEIGHT = 96;
const HEAD = 'text-xs text-muted-foreground';
const NUM = 'text-right';
const FOOT = 'mt-auto flex items-center gap-2 border-t pt-2 text-xs text-muted-foreground';

export function ActiveDialog({ model, currentHour }: { model: PopupModel; currentHour: number }) {
  const columns = platformHours(model.visits, model.today);
  const max = Math.max(0, ...columns.map((column) => PLATFORMS.reduce((sum, platform) => sum + column[platform], 0)));
  const dwell = model.visits.reduce((sum, visit) => sum + visit.endedOffset, 0);
  const totalAttention = dwell > 0 ? (model.active.value ?? 0) / dwell : undefined;
  return (
    <>
      <div className="flex flex-col gap-1">
        <div className="relative"><NightBands /><StackedBars columns={columns} height={STRIP_HEIGHT} maxValue={max} cursorIndex={currentHour} label={copy.ribbonLabel} /></div>
        <HourAxis cursorIndex={currentHour} />
      </div>
      <div className="grid grid-cols-[10px_minmax(0,1fr)_44px_70px_64px] items-center gap-x-2.5 gap-y-1.5 text-sm" role="table">
        <span /><span /><span className={cn(HEAD, NUM)}>{copy.columns.reels}</span><span className={cn(HEAD, NUM)}>{copy.columns.active}</span><span className={cn(HEAD, NUM)}>{copy.popup.dialogs.attention}</span>
        {PLATFORMS.map((platform) => (
          <span key={platform} className="contents">
            <Swatch kind={platform} /><span>{copy.platforms[platform]}</span>
            <span className={NUM}>{model.active.byPlatform[platform].visits}</span>
            <span className={NUM}>{formatDuration(model.active.byPlatform[platform].activeMs)}</span>
            <span className={NUM}>{model.active.byPlatform[platform].attention === undefined ? copy.popup.tiles.dash : formatRatio(model.active.byPlatform[platform].attention)}</span>
          </span>
        ))}
        <span className="contents font-semibold [&>span]:border-t [&>span]:pt-1.5">
          <span /><span>{copy.allPlatforms}</span>
          <span className={NUM}>{model.active.reels}</span>
          <span className={NUM}>{formatDuration(model.active.value ?? 0)}</span>
          <span className={NUM}>{totalAttention === undefined ? copy.popup.tiles.dash : formatRatio(totalAttention)}</span>
        </span>
      </div>
      <p className="text-xs text-muted-foreground">{signals(model)}</p>
      <p className={FOOT}>{copy.popup.dialogs.attentionNote}</p>
    </>
  );
}

function signals(model: PopupModel): string {
  const view = viewing(model.visits);
  const full = view.completions[3]!.youtube + view.completions[3]!.instagram + view.completions[3]!.facebook;
  const loops = view.completions[4]!.youtube + view.completions[4]!.instagram + view.completions[4]!.facebook;
  const skim = view.completions[1]!.youtube + view.completions[1]!.instagram + view.completions[1]!.facebook + view.completions[2]!.youtube + view.completions[2]!.instagram + view.completions[2]!.facebook;
  return copy.popup.dialogs.signals(view.quickSkips, view.medianActiveMs === undefined ? copy.unknown : formatDuration(view.medianActiveMs), full, skim, loops);
}

function endedText(run: PopupModel['runs'][number]): string {
  const base = copy.classes[run.ending];
  return run.rebound && run.gapToNextMs !== undefined ? `${base} · ${copy.popup.dialogs.backIn(formatDuration(run.gapToNextMs))}` : base;
}

export function RunsDialog({ model, currentHour }: { model: PopupModel; currentHour: number }) {
  return (
    <>
      <div className="relative block h-8 border-b">
        <NightBands />
        {model.runs.map((run) => <RunBar key={run.id} run={run} date={model.today} />)}
        <span className="absolute inset-y-0 border-l border-foreground" style={{ left: `${((currentHour + 0.5) / 24) * 100}%` }} aria-hidden="true" />
      </div>
      <HourAxis />
      {model.runs.length === 0 ? <p className="text-muted-foreground">{copy.popup.dialogs.noRuns}</p> : (
        <div className="grid grid-cols-[44px_minmax(0,1fr)_44px_64px] items-center gap-x-2.5 gap-y-2 text-sm">
          <span className={HEAD}>{copy.popup.dialogs.runColumns.start}</span><span className={HEAD}>{copy.popup.dialogs.runColumns.platforms}</span><span className={cn(HEAD, NUM)}>{copy.popup.dialogs.runColumns.reels}</span><span className={cn(HEAD, NUM)}>{copy.popup.dialogs.runColumns.active}</span>
          {model.runs.map((run) => (
            <span key={run.id} className="contents">
              <span>{formatClock(run.start)}</span>
              <span className="inline-flex min-w-0 items-center gap-1.5">{run.platforms.map((platform) => <Swatch key={platform} kind={platform} />)}<span className="truncate text-muted-foreground">{endedText(run)}</span></span>
              <span className={NUM}>{run.visits.length}</span>
              <span className={NUM}>{formatDuration(run.activeMs)}</span>
            </span>
          ))}
        </div>
      )}
      <p className={FOOT}><Swatch kind="run" />{copy.review.footer.gap}</p>
    </>
  );
}

export function GapsDialog({ model }: { model: PopupModel }) {
  const values = model.gap.gaps.map((gap) => gap.ms);
  const max = Math.max(4 * 3_600_000, ...values);
  return (
    <>
      <DotLine values={values} max={max} marker={model.gap.value} label={copy.popup.dialogs.gaps} />
      {values.length === 0 ? <p className="text-muted-foreground">{copy.popup.dialogs.noGaps}</p> : (
        <div className="grid grid-cols-[48px_16px_48px_minmax(0,1fr)] items-center gap-x-2.5 gap-y-2 text-sm">
          {model.gap.gaps.map((gap) => (
            <span key={gap.from.id} className="contents">
              <span>{formatClock(gap.from.end)}</span>
              <span className="text-muted-foreground">→</span>
              <span>{formatClock(gap.to.start)}</span>
              <span className={NUM}>{formatDuration(gap.ms)}</span>
            </span>
          ))}
        </div>
      )}
      <p className={FOOT}>{copy.popup.dialogs.gapsNote}</p>
    </>
  );
}

export function OfflineDialog({ model }: { model: PopupModel }) {
  const window = model.offline.window;
  const columns = copy.popup.dialogs.nightColumns;
  return (
    <>
      {window?.last && window.first ? (
        <p className="flex items-center gap-3 text-sm">
          <span className="inline-flex items-center gap-1.5"><Swatch kind={window.last.lastPlatform} />{formatClock(window.last.lastEnd)}</span>
          <span className="text-muted-foreground">→</span>
          <span className="inline-flex items-center gap-1.5"><Swatch kind={window.first.firstPlatform} />{formatClock(window.first.firstStart)}</span>
        </p>
      ) : null}
      <div className="grid grid-cols-[minmax(0,1fr)_56px_56px_72px] items-center gap-x-2.5 gap-y-1.5 text-sm">
        <span className={HEAD}>{columns.night}</span><span className={cn(HEAD, NUM)}>{columns.last}</span><span className={cn(HEAD, NUM)}>{columns.first}</span><span className={cn(HEAD, NUM)}>{columns.offline}</span>
        {model.offline.nights.map((night) => (
          <span key={night.fromDate} className="contents">
            <span className="text-muted-foreground">{formatDayShort(night.fromDate)} → {formatDayShort(night.toDate)}</span>
            <span className={NUM}>{night.last ? formatClock(night.last.lastEnd) : copy.popup.tiles.dash}</span>
            <span className={NUM}>{night.first ? formatClock(night.first.firstStart) : copy.popup.tiles.dash}</span>
            <span className={NUM}>{night.ms === undefined ? copy.unknown : formatDuration(night.ms)}</span>
          </span>
        ))}
      </div>
      <p className={FOOT}>{copy.review.sleepNote}</p>
    </>
  );
}
