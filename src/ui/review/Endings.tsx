// How runs end: ending class, rebounds, and the platform runs start on.

import { PLATFORMS } from '../../shared/visit';
import type { Repeats, ReturnCount } from '../analysis/returns';
import type { EndingCounts } from '../analysis/runs';
import { copy } from '../copy';
import { formatPercent } from '../format';
import { PLATFORM_BG } from '../glyphs';
import { cn } from '../lib/cn';
import { Grow } from '../motion';
import type { PlatformValues } from '../summarize';

interface EndingsProps {
  endings: EndingCounts;
  rebounds: number;
  total: number;
  starts: PlatformValues;
  /** Returns at 5 / 15 / 30 minutes with coverage (R17). */
  returns?: ReturnCount[];
  repeats?: Repeats;
  /** Narrow bars and no starting-platform row, for the popup dialog. */
  compact?: boolean;
  onReturns?: (minutes: number) => void;
  onRepeats?: () => void;
}

function pct(part: number, whole: number): string {
  return whole > 0 ? `${(part / whole) * 100}%` : '0%';
}

export function Endings({ endings, rebounds, total, starts, returns, repeats, compact = false, onReturns, onRepeats }: EndingsProps) {
  const full = endings.full + endings.loop;
  const classified = full + endings.skim + endings.skip;
  const other = endings.open + endings.interrupted;
  const startTotal = PLATFORMS.reduce((sum, platform) => sum + starts[platform], 0);
  const bar = cn('flex h-3.5 flex-none overflow-hidden rounded-sm [&>span]:block [&>span]:h-full', compact ? 'w-40' : 'w-full max-w-[300px]');
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex items-center gap-3">
        <span className={bar} role="img" aria-label={copy.review.endingClasses(full, endings.skim, endings.skip)}>
          <Grow axis="x" index={0} className="bg-ink-1" style={{ width: pct(full, classified) }} />
          <Grow axis="x" index={1} className="bg-ink-4" style={{ width: pct(endings.skim, classified) }} />
          <Grow axis="x" index={2} className="bg-ink-6" style={{ width: pct(endings.skip, classified) }} />
        </span>
        <span>{copy.review.endingClasses(full, endings.skim, endings.skip)}{other > 0 ? ` · ${copy.review.endingOther(endings.open, endings.interrupted)}` : ''}</span>
      </div>
      {returns ? (
        <div className="flex flex-col gap-1.5">
          <span className="text-muted-foreground">{copy.review.returns.title}</span>
          {returns.map((count, index) => (
            <div key={count.horizonMs} className={cn('flex items-center gap-3', onReturns && 'cursor-pointer hover:underline')} onClick={onReturns ? () => onReturns(count.horizonMs / 60_000) : undefined} role={onReturns ? 'button' : undefined} tabIndex={onReturns ? 0 : undefined} onKeyDown={onReturns ? (event) => { if (event.key === 'Enter' || event.key === ' ') onReturns(count.horizonMs / 60_000); } : undefined}>
              <span className="w-12 text-muted-foreground">{copy.review.returns.horizon(count.horizonMs / 60_000)}</span>
              <span className={bar} role="img" aria-label={`${copy.review.returns.horizon(count.horizonMs / 60_000)}: ${copy.review.returns.observed(count.returns, count.covered)}`}>
                <Grow axis="x" index={3 + index} className="bg-run" style={{ width: pct(count.returns, count.covered) }} />
                <span className="bg-ink-7" style={{ width: pct(count.covered - count.returns, count.covered) }} />
              </span>
              <span>
                {copy.review.returns.observed(count.returns, count.covered)}
                {count.share !== undefined ? ` · ${formatPercent(count.share)}` : ''}
                {count.covered < count.origins ? <span className="text-muted-foreground"> · {copy.review.returns.coverage(count.covered, count.origins)}</span> : null}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <span className={bar} role="img" aria-label={copy.review.rebounds(rebounds, total)}>
            <Grow axis="x" index={3} className="bg-run" style={{ width: pct(rebounds, total) }} />
            <span className="bg-ink-7" style={{ width: pct(total - rebounds, total) }} />
          </span>
          <span>{copy.review.rebounds(rebounds, total)}</span>
        </div>
      )}
      {!compact ? (
        <div className="flex items-center gap-3">
          <span className={bar} role="img" aria-label={copy.review.starts(starts.youtube, starts.instagram, starts.facebook)}>
            {PLATFORMS.map((platform) => <span key={platform} className={PLATFORM_BG[platform]} style={{ width: pct(starts[platform], startTotal) }} />)}
          </span>
          <span>{copy.review.starts(starts.youtube, starts.instagram, starts.facebook)}</span>
        </div>
      ) : null}
      {repeats ? (onRepeats ? <button type="button" className="cursor-pointer self-start text-left hover:underline" onClick={onRepeats}>{copy.review.repeats(repeats.count, repeats.reels)}</button> : <p>{copy.review.repeats(repeats.count, repeats.reels)}</p>) : null}
      <p className="text-xs text-muted-foreground">{copy.review.endCause}</p>
    </div>
  );
}
