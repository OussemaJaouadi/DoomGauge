// How visits are watched (R18): two histograms stacked by platform, and the quick-skip line.

import { COMPLETION_LABELS, DURATION_LABELS, bucketTotal, type Viewing as ViewingModel } from '../analysis/viewing';
import { copy } from '../copy';
import { formatDuration } from '../format';
import { StackedBars } from '../StackedBars';
import type { PlatformValues } from '../summarize';

function Histogram({ title, columns, labels, note, onBucket }: { title: string; columns: PlatformValues[]; labels: string[]; note?: string; onBucket?: (index: number) => void }) {
  const max = Math.max(0, ...columns.map(bucketTotal));
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-sm text-muted-foreground">{title}</span>
      <StackedBars columns={columns} height={90} maxValue={max} label={title} />
      <div className="grid text-center text-xs text-muted-foreground" style={{ gridTemplateColumns: `repeat(${labels.length}, minmax(0, 1fr))` }} aria-hidden="true">
        {labels.map((label, index) => (
          onBucket
            ? <button key={label} type="button" className="cursor-pointer rounded-sm hover:bg-accent/60" onClick={() => onBucket(index)}>{label}<br /><span className="text-foreground">{bucketTotal(columns[index]!)}</span></button>
            : <span key={label}>{label}<br /><span className="text-foreground">{bucketTotal(columns[index]!)}</span></span>
        ))}
      </div>
      {note ? <span className="text-xs text-muted-foreground">{note}</span> : null}
    </div>
  );
}

export function Viewing({ model, onBucket }: { model: ViewingModel; onBucket?: (kind: 'dur' | 'comp', index: number) => void }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-x-12">
        <Histogram title={copy.review.viewing.durations} columns={model.durations} labels={DURATION_LABELS} onBucket={onBucket ? (index) => onBucket('dur', index) : undefined} />
        <Histogram title={copy.review.viewing.completions} columns={model.completions} labels={COMPLETION_LABELS} note={model.unknownCompletion > 0 ? copy.review.viewing.unknown(model.unknownCompletion) : undefined} onBucket={onBucket ? (index) => onBucket('comp', index) : undefined} />
      </div>
      <p className="text-sm">
        {copy.review.viewing.stats(
          model.quickSkips,
          model.completed,
          model.medianActiveMs === undefined ? copy.unknown : formatDuration(model.medianActiveMs),
          model.meanActiveMs === undefined ? copy.unknown : formatDuration(model.meanActiveMs),
        )}
      </p>
    </div>
  );
}
