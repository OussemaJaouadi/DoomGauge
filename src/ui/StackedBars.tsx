// The strip: one column per hour, platform segments stacked, drawn as plain SVG rectangles.

import { PLATFORMS } from '../shared/visit';
import { copy } from './copy';
import { PLATFORM_FILL } from './glyphs';
import { cn } from './lib/cn';
import type { PlatformValues } from './summarize';

const UNIT = 10;
const BAR = 7.5;

interface StackedBarsProps {
  columns: PlatformValues[];
  /** Pixel height of the drawing area. */
  height: number;
  /** Value that fills the full height. Zero draws an empty strip. */
  maxValue: number;
  /** Column to mark with a thin cursor, for the current hour. */
  cursorIndex?: number;
  label: string;
  className?: string;
  /** Faint totals drawn behind the columns, e.g. the previous range at the same position. */
  ghost?: PlatformValues[];
  /** A line over the columns on the same scale, e.g. the range's mean per hour. */
  line?: number[];
  /** Draw the bottom rule. */
  rule?: boolean;
}

export function StackedBars({ columns, height, maxValue, cursorIndex, label, className, ghost, line, rule = true }: StackedBarsProps) {
  const width = columns.length * UNIT;
  const scale = maxValue > 0 ? height / maxValue : 0;
  const rects: { x: number; y: number; h: number; fill: string; key: string }[] = [];
  columns.forEach((values, index) => {
    let top = height;
    for (const platform of PLATFORMS) {
      const h = values[platform] * scale;
      if (h <= 0) continue;
      top -= h;
      rects.push({ x: index * UNIT + (UNIT - BAR) / 2, y: top, h, fill: PLATFORM_FILL[platform], key: `${index}-${platform}` });
    }
  });
  const ghosts = (ghost ?? []).map((values, index) => {
    const total = PLATFORMS.reduce((sum, platform) => sum + values[platform], 0) * scale;
    return { x: index * UNIT + (UNIT - BAR) / 2, y: height - total, h: total, key: `ghost-${index}` };
  }).filter((rect) => rect.h > 0);
  const points = line ? line.map((value, index) => `${index * UNIT + UNIT / 2},${height - Math.min(height, value * scale)}`).join(' ') : undefined;
  return (
    <svg className={cn('block w-full', rule && 'border-b', className)} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" style={{ height }} role="img" aria-label={label}>
      {ghosts.map((rect) => <rect key={rect.key} x={rect.x} y={rect.y} width={BAR} height={rect.h} fill="var(--ink-7)" opacity={0.6} />)}
      {rects.map((rect) => <rect key={rect.key} x={rect.x} y={rect.y} width={BAR} height={rect.h} fill={rect.fill} />)}
      {points ? <polyline points={points} fill="none" stroke="var(--text-muted)" strokeWidth={1.25} vectorEffect="non-scaling-stroke" strokeLinejoin="round" opacity={0.9} /> : null}
      {cursorIndex !== undefined && cursorIndex >= 0 && cursorIndex < columns.length ? (
        <rect x={cursorIndex * UNIT + 0.4} y={0} width={0.7} height={height} fill="var(--text)" />
      ) : null}
    </svg>
  );
}

interface HourAxisProps {
  cursorIndex?: number;
  className?: string;
}

/** Hour marks under a 24-column strip, with "now" at the cursor's position. */
export function HourAxis({ cursorIndex, className }: HourAxisProps) {
  const marks = copy.hourAxis.map((text, index) => ({ text, hour: index * 6 }));
  return (
    <div className={cn('relative h-4 text-xs text-muted-foreground', className)} aria-hidden="true">
      {marks.map((mark) => (
        <span key={mark.hour} style={{ left: `${(mark.hour / 24) * 100}%` }} className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full">{mark.text}</span>
      ))}
      {cursorIndex !== undefined ? (
        <span style={{ left: `${((cursorIndex + 0.5) / 24) * 100}%` }} className="absolute -translate-x-1/2 text-foreground">{copy.now}</span>
      ) : null}
    </div>
  );
}
