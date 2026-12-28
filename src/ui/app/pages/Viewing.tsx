// Viewing: how I watch a reel. Facts first, then the two distributions.

import { copy } from '../../copy';
import { formatDuration, formatPercent, formatRate } from '../../format';
import { Viewing } from '../../review/Viewing';
import { Block, Instrument } from '../Instrument';
import type { PageProps } from '../router';

export function ViewingPage({ model, openDrawer }: PageProps) {
  const view = model.viewing;
  const loops = view.completions[4] ? view.completions[4].youtube + view.completions[4].instagram + view.completions[4].facebook : 0;
  const total = Math.max(1, model.visits.length);
  return (
    <div className="flex flex-col gap-8">
      <div className="grid grid-cols-2 gap-x-6 gap-y-5 border-b pb-4 md:grid-cols-3 xl:grid-cols-6">
        <Instrument value={view.quickSkips} format={(count) => String(Math.round(count))} label={`quick skips · ${formatPercent(view.quickSkips / total)} of ${model.visits.length}`} onOpen={() => openDrawer('bucket:dur:0')} />
        <Instrument value={view.medianActiveMs} format={formatDuration} label={`median visit · mean ${view.meanActiveMs === undefined ? copy.unknown : formatDuration(view.meanActiveMs)}`} />
        <Instrument value={loops} format={(count) => String(Math.round(count))} label={`loops · ${formatPercent(loops / total)} of visits`} onOpen={() => openDrawer('bucket:comp:4')} />
        <Instrument value={model.repeats.count} format={(count) => String(Math.round(count))} label={`${copy.review.repeats(model.repeats.count, model.repeats.reels)} · ${copy.app.back(view.backCount)}`} onOpen={() => openDrawer('repeats')} />
        <Instrument value={view.maxRate} format={(rate) => `${formatRate(rate)}×`} fallback={copy.unknown} label={view.maxRate === undefined ? copy.app.hints.unknownFacts : copy.app.fast(view.fastVisits, `${formatRate(view.maxRate)}×`)} />
        <Instrument value={view.mutedShare} format={formatPercent} fallback={copy.unknown} label={view.mutedShare === undefined ? copy.app.hints.unknownFacts : copy.app.muted(formatPercent(view.mutedShare))} />
      </div>
      <Block title={copy.app.nav.viewing}>
        <Viewing model={view} onBucket={(kind, index) => openDrawer(`bucket:${kind}:${index}`)} />
      </Block>
    </div>
  );
}
