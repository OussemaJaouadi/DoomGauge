// Dialogs about the shape of today's runs: inside a run, night share, how runs ended.

import { copy } from '../copy';
import { formatClock, formatDuration, formatPercent, formatRate, formatRatio } from '../format';
import { Dumbbell, INK_BG, Ring, Swatch } from '../glyphs';
import { cn } from '../lib/cn';
import { inkLevel } from '../review/Density';
import { Endings } from '../review/Endings';
import { HourAxis } from '../StackedBars';
import type { PopupModel } from './model';

const FOOT = 'mt-auto border-t pt-2 text-xs text-muted-foreground';

export function InsideDialog({ model }: { model: PopupModel }) {
  if (model.pace.perRun.length === 0) {
    return <p className="text-muted-foreground">{copy.review.insideNone}</p>;
  }
  return (
    <>
      {model.pace.perRun.map(({ run, anatomy }) => {
        const hop = run.hops[0];
        return (
          <div key={run.id} className="flex flex-col gap-2">
            <span className="text-xs text-muted-foreground">{formatClock(run.start)} to {formatClock(run.end)} · {formatDuration(run.activeMs)}</span>
            <dl className="grid grid-cols-[104px_minmax(0,1fr)] items-center gap-y-1 text-sm">
              <dt className="text-muted-foreground">{copy.review.anatomy.pace}</dt>
              <dd><Dumbbell from={anatomy.first.pace} to={anatomy.last.pace} min={0} max={Math.max(anatomy.first.pace, anatomy.last.pace) * 1.4 || 1} fromLabel={formatRate(anatomy.first.pace)} toLabel={formatRate(anatomy.last.pace)} label={copy.review.anatomy.pace} /></dd>
              <dt className="text-muted-foreground">{copy.review.anatomy.completion}</dt>
              <dd>
                {anatomy.first.completion !== undefined && anatomy.last.completion !== undefined
                  ? <Dumbbell from={anatomy.first.completion} to={anatomy.last.completion} min={0} max={Math.max(1, anatomy.first.completion, anatomy.last.completion) * 1.2} fromLabel={formatRatio(anatomy.first.completion)} toLabel={formatRatio(anatomy.last.completion)} label={copy.review.anatomy.completion} />
                  : <span className="text-muted-foreground">{copy.unknown}</span>}
              </dd>
              <dt className="text-muted-foreground">{copy.review.anatomy.skips}</dt>
              <dd><Dumbbell from={anatomy.first.skipShare} to={anatomy.last.skipShare} min={0} max={1.2} fromLabel={formatPercent(anatomy.first.skipShare)} toLabel={formatPercent(anatomy.last.skipShare)} label={copy.review.anatomy.skips} /></dd>
            </dl>
            <span className="text-xs">
              {hop
                ? <span className="inline-flex items-center gap-1.5"><Swatch kind={hop.from} /><span className="text-muted-foreground">→</span><Swatch kind={hop.to} /><span className="text-muted-foreground">{copy.popup.dialogs.hopAt(copy.platforms[hop.from], copy.platforms[hop.to], Math.round((hop.at * run.wallMs) / 60_000), Math.round(run.wallMs / 60_000))}</span></span>
                : <span className="text-muted-foreground">{copy.popup.dialogs.noHop}</span>}
            </span>
          </div>
        );
      })}
      <p className={FOOT}>{copy.popup.dialogs.thirds}</p>
    </>
  );
}

export function NightDialog({ model }: { model: PopupModel }) {
  const max = Math.max(0, ...model.hours);
  const total = model.hours.reduce((sum, ms) => sum + ms, 0);
  const night = model.night.value;
  const nightMs = night === undefined ? 0 : night * total;
  return (
    <>
      <div className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-x-4">
        <Ring fraction={night ?? 0} center={night === undefined ? copy.popup.tiles.dash : formatPercent(night)} label={copy.popup.dialogs.night} />
        <div>
          <div className="hour-grid h-[22px] gap-[3px]" role="img" aria-label={copy.review.densityLabel}>
            {model.hours.map((ms, hour) => {
              const level = inkLevel(ms, max);
              return <span key={hour} className={cn('block', level === 0 ? 'bg-border' : INK_BG[7 - level])} />;
            })}
          </div>
          <HourAxis />
        </div>
      </div>
      <p className={FOOT}>{copy.popup.dialogs.nightNote(formatDuration(nightMs), formatDuration(total - nightMs))}</p>
    </>
  );
}

export function EndingsDialog({ model }: { model: PopupModel }) {
  return <Endings endings={model.endings.counts} rebounds={model.endings.rebounds} total={model.runs.length} starts={{ youtube: 0, instagram: 0, facebook: 0 }} compact />;
}
