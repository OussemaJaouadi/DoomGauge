// Responsive inline-SVG Sitting Spark-Strip — one bar per reel visit (exact count, no sampling),
// scaled cleanly to fit narrow containers, with vertical crimson hop seams.

import { classify } from '../analysis/classify';
import type { SittingWeight } from '../analysis/sittingWeight';
import { cn } from '../lib/cn';

interface SparkStripProps {
  sitting: SittingWeight;
  height?: number;
  className?: string;
}

const BAR_W = 3.5;
const GAP = 2;
const HOP_W = 1.5;

export function SparkStrip({ sitting, height = 16, className }: SparkStripProps) {
  const visits = sitting.run.visits;
  if (visits.length === 0) {
    return null;
  }

  let cursor = 0;
  let prevPlatform = visits[0]!.platform;
  const rects: { key: string; x: number; w: number; h: number; fill: string }[] = [];

  for (let i = 0; i < visits.length; i++) {
    const visit = visits[i]!;
    if (i > 0 && visit.platform !== prevPlatform) {
      rects.push({ key: `hop-${visit.id}`, x: cursor, w: HOP_W, h: height, fill: 'var(--bedtime)' });
      cursor += HOP_W + GAP;
    }
    prevPlatform = visit.platform;
    const cls = classify(visit);
    const skip = cls === 'skip';
    const loop = cls === 'loop' || (visit.loops ?? 0) > 0;
    const frac = skip ? 0.28 : cls === 'skim' ? 0.62 : 1;
    const fill = skip
      ? sitting.isDeepPull ? 'var(--pull-skipped)' : 'var(--skipped)'
      : loop
        ? 'var(--text)'
        : sitting.isDeepPull ? 'var(--pull-watched)' : 'var(--watched)';
    rects.push({ key: visit.id, x: cursor, w: BAR_W, h: Math.max(3, Math.round(frac * height)), fill });
    cursor += BAR_W + GAP;
  }

  const totalW = Math.max(1, cursor - GAP);
  const maxRenderW = Math.min(260, totalW);

  return (
    <svg
      width={maxRenderW}
      height={height}
      viewBox={`0 0 ${totalW} ${height}`}
      preserveAspectRatio="none"
      className={cn('block max-w-full shrink', className)}
      role="img"
      aria-label={`${visits.length} reels: ${sitting.watchedCount} settled, ${sitting.fastSkips} fast skips under 3 seconds`}
    >
      {rects.map((bar) => (
        <rect
          key={bar.key}
          x={bar.x}
          y={height - bar.h}
          width={bar.w}
          height={bar.h}
          rx={0.5}
          fill={bar.fill}
        />
      ))}
    </svg>
  );
}
