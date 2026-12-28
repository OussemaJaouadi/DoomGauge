// First third against last third of the runs in range, and where platform hops happen.

import type { AggregateAnatomy } from '../analysis/anatomy';
import { copy } from '../copy';
import { formatPercent, formatRate, formatRatio } from '../format';
import { Dumbbell } from '../glyphs';

const DT = 'text-muted-foreground';

export function InsideRuns({ anatomy, hops }: { anatomy?: AggregateAnatomy; hops: [number, number, number] }) {
  const totalHops = hops[0] + hops[1] + hops[2];
  return (
    <div className="flex flex-col gap-4">
      {anatomy ? (
        <dl className="grid grid-cols-[140px_minmax(0,1fr)] items-center gap-y-2 text-sm">
          <dt className={DT}>{copy.review.anatomy.pace}</dt>
          <dd><Dumbbell from={anatomy.first.pace} to={anatomy.last.pace} min={0} max={Math.max(anatomy.first.pace, anatomy.last.pace) * 1.4 || 1} fromLabel={formatRate(anatomy.first.pace)} toLabel={formatRate(anatomy.last.pace)} label={`${copy.review.anatomy.pace}: ${formatRate(anatomy.first.pace)} then ${formatRate(anatomy.last.pace)}`} /></dd>
          <dt className={DT}>{copy.review.anatomy.completion}</dt>
          <dd>
            {anatomy.first.completion !== undefined && anatomy.last.completion !== undefined
              ? <Dumbbell from={anatomy.first.completion} to={anatomy.last.completion} min={0} max={Math.max(1, anatomy.first.completion, anatomy.last.completion) * 1.2} fromLabel={formatRatio(anatomy.first.completion)} toLabel={formatRatio(anatomy.last.completion)} label={`${copy.review.anatomy.completion}: ${formatRatio(anatomy.first.completion)} then ${formatRatio(anatomy.last.completion)}`} />
              : <span className={DT}>{copy.unknown}</span>}
          </dd>
          <dt className={DT}>{copy.review.anatomy.skips}</dt>
          <dd><Dumbbell from={anatomy.first.skipShare} to={anatomy.last.skipShare} min={0} max={1.2} fromLabel={formatPercent(anatomy.first.skipShare)} toLabel={formatPercent(anatomy.last.skipShare)} label={`${copy.review.anatomy.skips}: ${formatPercent(anatomy.first.skipShare)} then ${formatPercent(anatomy.last.skipShare)}`} /></dd>
          <dt className={DT}>{copy.review.anatomy.attention}</dt>
          <dd><Dumbbell from={anatomy.first.attention} to={anatomy.last.attention} min={0} max={1.2} fromLabel={formatRatio(anatomy.first.attention)} toLabel={formatRatio(anatomy.last.attention)} label={`${copy.review.anatomy.attention}: ${formatRatio(anatomy.first.attention)} then ${formatRatio(anatomy.last.attention)}`} /></dd>
        </dl>
      ) : <p className={DT}>{copy.review.insideNone}</p>}
      <div className="grid grid-cols-[140px_minmax(0,220px)_auto] items-center gap-x-3 text-sm">
        <span className={DT}>{copy.review.anatomy.hops}</span>
        <span className="flex h-3 overflow-hidden rounded-sm" role="img" aria-label={`${copy.review.anatomy.hops}: ${copy.review.hopCounts(hops[0], hops[1], hops[2])}`}>
          {totalHops > 0 ? (
            <>
              <span className="bg-ink-6" style={{ width: `${(hops[0] / totalHops) * 100}%` }} />
              <span className="bg-ink-4" style={{ width: `${(hops[1] / totalHops) * 100}%` }} />
              <span className="bg-run" style={{ width: `${(hops[2] / totalHops) * 100}%` }} />
            </>
          ) : <span className="w-full bg-border" />}
        </span>
        <span>{copy.review.hopCounts(hops[0], hops[1], hops[2])}</span>
      </div>
    </div>
  );
}
