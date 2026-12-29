// 12px Sitting Spark-Strip Barcode — 1-second headache-safe visual of a sitting's reel sequence.
// Tall solid block = full/loop, medium = skim, hairline tick = <3s fast skip, top dot = platform hop.

import { classify } from '../analysis/classify';
import type { SittingWeight } from '../analysis/weight';
import { cn } from '../lib/cn';

interface SparkStripProps {
  sitting: SittingWeight;
  height?: number;
  className?: string;
}

const MAX_BARS = 80;

export function SparkStrip({ sitting, height = 14, className }: SparkStripProps) {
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
    const h = skip ? 0.25 : cls === 'skim' ? 0.58 : 1;
    bars.push({ key: visit.id, h, skip, loop, hop });
  }

  return (
    <span
      className={cn('inline-flex items-end gap-[1.5px]', className)}
      style={{ height }}
      role="img"
      aria-label={`${sitting.watchedCount} settled, ${sitting.fastSkips} fast skips`}
    >
      {bars.map((bar) => (
        <span key={bar.key} className="relative flex h-full w-[3px] flex-none flex-col justify-end">
          {bar.hop ? (
            <span className="absolute -top-[2px] left-[0.5px] h-[2px] w-[2px] rounded-full bg-bedtime" aria-hidden="true" />
          ) : null}
          <span
            className={cn(
              'block w-full',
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
      ))}
    </span>
  );
}
