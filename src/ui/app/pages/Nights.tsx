// Nights: the sleep edge, night share, first and last reel drift, evening slots.

import { copy } from '../../copy';
import { formatDuration, formatMinutes, formatPercent } from '../../format';
import { Ring, Swatch } from '../../glyphs';
import { SleepEdge } from '../../review/SleepEdge';
import { Block, Instrument } from '../Instrument';
import type { PageProps } from '../router';

const W = 600;
const H = 90;

function Drift({ points }: { points: { date: string; firstMin: number; lastMin: number }[] }) {
  if (points.length < 2) {
    return <p className="text-sm text-muted-foreground">{copy.app.unavailable}</p>;
  }
  const x = (index: number) => 6 + (index / (points.length - 1)) * (W - 12);
  const y = (minutes: number) => H - 4 - Math.min(1, Math.max(0, minutes / 1560)) * (H - 8);
  return (
    <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={copy.app.blocks.drift}>
      <polyline points={points.map((point, index) => `${x(index)},${y(point.firstMin)}`).join(' ')} fill="none" stroke="var(--run)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      <polyline points={points.map((point, index) => `${x(index)},${y(point.lastMin)}`).join(' ')} fill="none" stroke="var(--night)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function NightsPage({ model, openDrawer }: PageProps) {
  const total = model.hours.reduce((sum, ms) => sum + ms, 0);
  const night = model.night.value;
  const evening = model.recurrence?.slots.filter((slot) => slot.fromMin >= 18 * 60) ?? [];
  const drift = model.weeks.drift.filter((point) => point.date >= model.range.fromDate && point.date <= model.range.toDate);
  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] xl:gap-x-10">
      <Block title={copy.app.blocks.sleep} hint={copy.review.sleepHint} aside={model.offlineMedian === undefined ? undefined : `median ${formatDuration(model.offlineMedian)}`}>
        <SleepEdge nights={model.nights} median={model.offlineMedian} />
        <button type="button" className="self-start text-xs text-muted-foreground hover:underline" onClick={() => openDrawer('nights')}>{copy.app.drawer.openRecord}</button>
      </Block>
      <div className="flex flex-col gap-8">
        <Block title={copy.app.blocks.nightShare} hint={copy.metrics.night.toLowerCase()}>
          <div className="flex items-center gap-5">
            <Ring fraction={night ?? 0} label={copy.app.blocks.nightShare} className="w-24" center={night === undefined ? copy.popup.tiles.dash : formatPercent(night)} />
            <Instrument value={night} format={formatPercent} label={night === undefined ? copy.unknown : `${formatDuration(night * total)} of ${formatDuration(total)}`} baseline={model.night.baseline} className="flex-1" />
          </div>
        </Block>
        <Block title={copy.app.blocks.drift} hint="minutes since midnight · teal first · amber last">
          <Drift points={drift} />
        </Block>
        <Block title={copy.app.blocks.eveningSlots}>
          {model.recurrence === undefined ? <p className="text-sm text-muted-foreground">{copy.review.recurrence.unavailable}</p> : null}
          {model.recurrence && evening.length === 0 ? <p className="text-sm text-muted-foreground">{copy.review.recurrence.none(model.recurrence.recordedDays)}</p> : null}
          {evening.map((slot) => (
            <button key={slot.fromMin} type="button" className="inline-flex cursor-pointer items-center gap-2 self-start text-sm hover:underline" onClick={() => openDrawer(`slot:${slot.fromMin}`)}>
              <Swatch kind="run" />{copy.review.recurrence.slot(formatMinutes(slot.fromMin), formatMinutes(slot.toMin), slot.days, model.recurrence!.recordedDays)}
            </button>
          ))}
        </Block>
      </div>
    </div>
  );
}
