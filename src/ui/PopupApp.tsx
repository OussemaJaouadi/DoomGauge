// Today's derived lines at a glance. The logs live behind each tile, in a dialog.

import { useMemo, useState } from 'react';

import { Button } from './components/button';
import { Dialog, DialogContent } from './components/dialog';
import { Skeleton } from './components/skeleton';
import { TooltipProvider } from './components/tooltip';
import { copy } from './copy';
import { formatClock, formatDateLong, formatDuration, formatPercent, formatRate } from './format';
import { Donut, Dumbbell, MiniBars, Ring, Swatch } from './glyphs';
import { MotionProvider, Reveal } from './motion';
import { Notice } from './Notice';
import { ActiveDialog, GapsDialog, OfflineDialog, RunsDialog } from './popup/logDialogs';
import { NightBands, RunBar } from './review/RunsTimeline';
import { buildPopupModel, popupRange, todayKey } from './popup/model';
import { EndingsDialog, InsideDialog, NightDialog } from './popup/runDialogs';
import { HourLine, Tile } from './popup/Tile';
import { useSettings } from './app/useSettings';
import { useActivity } from './useActivity';
import { useVisits } from './useVisits';

type DialogKind = 'active' | 'runs' | 'gaps' | 'inside' | 'night' | 'endings' | 'offline';

function openPage(file: string): void {
  void chrome.tabs.create({ url: chrome.runtime.getURL(file) }).then(() => window.close());
}

function baselineText(low: number, high: number, format: (value: number) => string): string {
  return copy.baseline.range(format(low), format(high));
}

export function PopupApp() {
  const now = Date.now();
  const today = todayKey(now);
  const currentHour = new Date(now).getHours();
  const range = useMemo(() => popupRange(today), [today]);
  const read = useVisits(range, true);
  const activity = useActivity({ fromDate: today, toDate: today });
  const [settings] = useSettings();
  const model = useMemo(
    () => (read.visits ? buildPopupModel(read.visits, today, Date.now(), settings) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [read.visits, today, settings.sessionGapMs, settings.nightWindow],
  );
  const [dialog, setDialog] = useState<DialogKind | undefined>(undefined);
  const savingIssues = activity.data?.savingIssues ?? 0;
  const dialogs = copy.popup.dialogs;
  const tiles = copy.popup.tiles;

  return (
    <TooltipProvider>
      <MotionProvider>
      <main className="flex h-[580px] w-[540px] flex-col gap-2 overflow-hidden px-5 py-3.5">
        <header className="flex items-baseline justify-between gap-3 whitespace-nowrap text-xs text-muted-foreground">
          <span className="text-base font-medium text-foreground">{copy.today}</span>
          <span className="truncate">{formatDateLong(today)}, {formatClock(read.readAt ?? now)} · {copy.baseline.popup}</span>
        </header>

        {read.status === 'loading' ? (
          <div className="flex flex-col gap-2" role="status">
            <span className="sr-only">{copy.loading}</span>
            <Skeleton className="h-[18px] rounded-sm" />
            <div className="grid grid-cols-3 gap-2">{[0, 1, 2, 3, 4, 5].map((index) => <Skeleton key={index} className="h-[82px]" />)}</div>
            <Skeleton className="h-9" />
          </div>
        ) : null}
        {read.status === 'error' ? <Notice kind="error" detail={read.error} onRetry={read.retry} /> : null}

        {model ? (
          <>
            <HourLine cells={model.cells} hours={model.hours} currentHour={currentHour} onClick={() => setDialog('active')} />
            <button type="button" className="relative block h-7 w-full cursor-pointer rounded-sm border-b outline-none hover:bg-accent/30 focus-visible:ring-2 focus-visible:ring-ring" onClick={() => setDialog('runs')} aria-label={dialogs.runs}>
              <NightBands />
              {model.runs.map((run, index) => <RunBar key={run.id} run={run} date={today} index={index} />)}
              <span className="absolute inset-y-0 border-l border-foreground" style={{ left: `${((currentHour + 0.5) / 24) * 100}%` }} aria-hidden="true" />
            </button>
            <div className="grid grid-cols-2 gap-2">
              <Tile
                name={dialogs.active}
                glyph={<Donut values={model.active.platforms} stroke={16} label="" className="size-10" />}
                number={formatDuration(model.active.value ?? 0)}
                numeric={{ value: model.active.value ?? 0, format: formatDuration }}
                label={copy.metrics.active.toLowerCase()}
                value={model.active.value ?? 0}
                baseline={model.active.baseline}
                baselineLabel={model.active.baseline ? baselineText(model.active.baseline.min, model.active.baseline.max, formatDuration) : ''}
                index={0}
                lead
                onClick={() => setDialog('active')}
              />
              <Tile
                name={dialogs.active}
                glyph={<MiniBars values={model.hours} height={28} label="" className="w-16" />}
                number={copy.reels(model.active.reels)}
                numeric={{ value: model.active.reels, format: (count) => copy.reels(Math.round(count)) }}
                label={`${model.runCount.count} ${copy.app.blocks.sessions.toLowerCase()}`}
                baselineLabel=""
                index={1}
                lead
                onClick={() => setDialog('runs')}
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
                <Tile
                name={dialogs.runs}
                glyph={<MiniBars values={model.runs.map((run) => run.activeMs)} height={28} label="" className="w-10" />}
                number={tiles.runs(model.runCount.count)}
                numeric={{ value: model.runCount.count, format: (count) => tiles.runs(Math.round(count)) }}
                index={1}
                label={model.runCount.longest ? tiles.longest(formatDuration(model.runCount.longest.activeMs)) : dialogs.noRuns}
                value={model.runCount.count}
                baseline={model.runCount.baseline}
                baselineLabel={model.runCount.baseline ? baselineText(model.runCount.baseline.min, model.runCount.baseline.max, String) : ''}
                onClick={() => setDialog('runs')}
              />
              <Tile
                name={dialogs.gaps}
                glyph={<MiniBars values={model.gap.gaps.map((gap) => gap.ms)} height={28} label="" className="w-10" />}
                number={model.gap.value === undefined ? tiles.dash : formatDuration(model.gap.value)}
                numeric={model.gap.value === undefined ? undefined : { value: model.gap.value, format: formatDuration }}
                label={tiles.gap}
                index={2}
                value={model.gap.value}
                baseline={model.gap.baseline}
                baselineLabel={model.gap.baseline ? baselineText(model.gap.baseline.min, model.gap.baseline.max, formatDuration) : ''}
                onClick={() => setDialog('gaps')}
              />
              <Tile
                name={dialogs.inside}
                glyph={model.pace.first !== undefined && model.pace.last !== undefined
                  ? <Dumbbell from={model.pace.first} to={model.pace.last} min={0} max={Math.max(model.pace.first, model.pace.last) * 1.25 || 1} label="" className="w-10" />
                  : <span />}
                number={model.pace.first !== undefined && model.pace.last !== undefined ? `${formatRate(model.pace.first)} → ${formatRate(model.pace.last)}` : tiles.dash}
                label={tiles.pace}
                index={3}
                value={model.pace.last}
                baseline={model.pace.baseline}
                baselineLabel={model.pace.baseline ? baselineText(model.pace.baseline.min, model.pace.baseline.max, formatRate) : ''}
                onClick={() => setDialog('inside')}
              />
              <Tile
                name={dialogs.night}
                glyph={<Ring fraction={model.night.value ?? 0} stroke={18} label="" className="size-7" />}
                number={model.night.value === undefined ? tiles.dash : formatPercent(model.night.value)}
                numeric={model.night.value === undefined ? undefined : { value: model.night.value, format: formatPercent }}
                label={tiles.night}
                index={4}
                value={model.night.value}
                baseline={model.night.baseline}
                baselineLabel={model.night.baseline ? baselineText(model.night.baseline.min, model.night.baseline.max, formatPercent) : ''}
                onClick={() => setDialog('night')}
              />
              <Tile
                name={dialogs.endings}
                glyph={<span className="inline-flex h-2 w-10 gap-px" aria-hidden="true"><span className="flex-1 bg-ink-1" /><span className="flex-1 bg-ink-4" /><span className="flex-1 bg-ink-6" /></span>}
                number={`${model.endings.counts.full + model.endings.counts.loop} · ${model.endings.counts.skim} · ${model.endings.counts.skip}`}
                label={model.endings.counts.open > 0 ? `${tiles.endings} · ${copy.classes.open}` : tiles.endings}
                index={5}
                value={model.endings.rebounds}
                baseline={model.endings.baseline}
                baselineLabel={model.endings.baseline ? baselineText(model.endings.baseline.min, model.endings.baseline.max, String) : ''}
                onClick={() => setDialog('endings')}
              />
            </div>

            {model.offline.window?.ms !== undefined && model.offline.window.last && model.offline.window.first ? (
              <Reveal index={8}><button
                type="button"
                className="flex w-full min-w-0 cursor-pointer items-center gap-2.5 overflow-hidden whitespace-nowrap rounded-md border bg-card px-2.5 py-1.5 text-left text-sm outline-none transition-[border-color,background-color,transform] duration-150 hover:border-muted-foreground hover:bg-accent/50 active:scale-[0.985] focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                onClick={() => setDialog('offline')}
                aria-label={tiles.open(dialogs.offline)}
              >
                <Swatch kind="night" />
                <span className="font-medium">{formatDuration(model.offline.window.ms)}</span>
                <span className="truncate text-muted-foreground">{tiles.offline(formatClock(model.offline.window.last.lastEnd), formatClock(model.offline.window.first.firstStart))}</span>
                {model.offline.baseline ? <span className="ml-auto flex-none text-muted-foreground">{tiles.usual(`${formatDuration(model.offline.baseline.min)}–${formatDuration(model.offline.baseline.max)}`)}</span> : null}
              </button></Reveal>
            ) : (model.visits.length === 0 ? <Notice kind="empty" /> : null)}

            {savingIssues > 0 ? <Notice kind="saving" detail={copy.savingIssues(savingIssues)} /> : null}
            {read.status === 'stale' ? <Notice kind="error" detail={read.error} onRetry={read.retry} /> : null}

            <Dialog open={dialog !== undefined} onOpenChange={(open) => { if (!open) setDialog(undefined); }}>
              {dialog ? (
                <DialogContent className="inset-4" title={dialogs[dialog]} description={dialog === 'active' ? dialogs.logs : dialog === 'offline' ? dialogs.nights : undefined} closeLabel={dialogs.close}>
                  {dialog === 'active' ? <ActiveDialog model={model} currentHour={currentHour} /> : null}
                  {dialog === 'runs' ? <RunsDialog model={model} currentHour={currentHour} /> : null}
                  {dialog === 'gaps' ? <GapsDialog model={model} /> : null}
                  {dialog === 'inside' ? <InsideDialog model={model} /> : null}
                  {dialog === 'night' ? <NightDialog model={model} /> : null}
                  {dialog === 'endings' ? <EndingsDialog model={model} /> : null}
                  {dialog === 'offline' ? <OfflineDialog model={model} /> : null}
                </DialogContent>
              ) : null}
            </Dialog>
          </>
        ) : null}

        {model ? (
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-end gap-3 rounded-md border bg-card px-3 py-2">
            <span className="text-xs leading-tight text-muted-foreground">last 7<br />days</span>
            <MiniBars values={model.last7Days} height={30} label="Active time per day, last 7 days" />
            <span className="font-mono text-xs text-muted-foreground">{formatDuration(model.last7Total)}</span>
          </div>
        ) : null}
        <Button size="wide" className="mt-auto h-[32px] text-sm" onClick={() => openPage('app.html')}>{copy.openApp}</Button>
      </main>
      </MotionProvider>
    </TooltipProvider>
  );
}
