// 16px Sitting Spark-Strip Barcode — readable sequence of settled reels vs <3s fast skips,
// with crisp vertical hop seam markers (replacing tiny invisible top dots).

import { classify } from '../analysis/classify';
import type { SittingWeight } from '../analysis/weight';
import { cn } from '../lib/cn';

interface SparkStripProps {
  sitting: SittingWeight;
  height?: number;
  className?: string;
}

const MAX_BARS = 64;

export function SparkStrip({ sitting, height = 16, className }: SparkStripProps) {
  const visits = sitting.run.visits;
  if (visits.length === 0) {
    return null;
  }
  const step = visits.length > MAX_BARS ? visits.length / MAX_BARS : 1;
  const count = Math.min(visits.length, MAX_BARS);
  const bars: { key: string; h: number; skip: boolean; loop: boolean; hop: boolean }[] = [];
  let prevPlatform = visits[0]!.platform;

  for (let i = 0; i < count; i++) {
    const visit = visits[Math.floor(i * step)]!;
    const cls = classify(visit);
    const skip = cls === 'skip';
    const loop = cls === 'loop' || (visit.loops ?? 0) > 0;
    const hop = i > 0 && visit.platform !== prevPlatform;
    prevPlatform = visit.platform;
    const h = skip ? 0.28 : cls === 'skim' ? 0.62 : 1;
    bars.push({ key: visit.id, h, skip, loop, hop });
  }

  return (
    <span
      className={cn('inline-flex items-end gap-[2px]', className)}
      style={{ height }}
      role="img"
      aria-label={`${sitting.watchedCount} settled, ${sitting.fastSkips} fast skips`}
    >
      {bars.map((bar) => (
        <span key={bar.key} className="inline-flex h-full items-end gap-[2px]">
          {bar.hop ? <span className="h-full w-[1.5px] bg-bedtime/80" aria-hidden="true" /> : null}
          <span className="flex h-full w-[3.5px] flex-none flex-col justify-end">
            <span
              className={cn(
                'block w-full rounded-[0.5px]',
                bar.skip
                  ? sitting.isDeepPull ? 'bg-pull-skipped' : 'bg-skipped'
                  : bar.loop
                    ? 'bg-foreground'
                    : sitting.isDeepPull ? 'bg-pull-watched' : 'bg-watched',
              )}
              style={{ height: `${Math.round(bar.h * 100)}%` }}
              aria-hidden="true"
            />
          </span>
        </span>
      ))}
    </span>
  );
}
