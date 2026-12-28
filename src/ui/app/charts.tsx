// Real charts for the Trends page: axes, values, legends, reference lines. Hand-written SVG that
// measures its container, so one unit is one pixel and text keeps its size.

import { useEffect, useRef, useState } from 'react';

import { PLATFORMS, type PlatformValues } from '../../shared/visit';
import { median } from '../analysis/classify';
import { linearTrend, linearTrendXY, rollingMedian } from '../analysis/weeks';
import { copy } from '../copy';
import { INK_BG, PLATFORM_FILL, Swatch } from '../glyphs';
import { cn } from '../lib/cn';

const FALLBACK_W = 1000;
const PAD = { left: 64, right: 20, top: 24, bottom: 32 };
const AXIS = 'fill-muted-foreground font-mono text-xs';

/** Width of the chart's container, so one SVG unit is one pixel and text keeps its size. */
function useWidth(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(FALLBACK_W);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const next = Math.round(entries[0]?.contentRect.width ?? FALLBACK_W);
      if (next > 0) setWidth(next);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

function evenTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0];
  return Array.from({ length: count + 1 }, (_, index) => (index * max) / count);
}

/** Round-number ticks for a duration axis in ms: steps of 1, 2, 5, 10, 15, 30, 60 or 120 minutes. */
export function durationTicks(maxMs: number): number[] {
  const steps = [60_000, 120_000, 300_000, 600_000, 900_000, 1_800_000, 3_600_000, 7_200_000];
  const step = steps.find((candidate) => maxMs / candidate <= 6) ?? steps[steps.length - 1]!;
  const ticks: number[] = [];
  for (let value = 0; value <= maxMs + step * 0.01; value += step) ticks.push(value);
  return ticks;
}

function GridY({ ticks, y, format, width }: { ticks: number[]; y: (value: number) => number; format: (value: number) => string; width: number }) {
  return (
    <>
      {ticks.map((tick, index) => (
        <g key={tick}>
          <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--border)" strokeDasharray={index === 0 ? undefined : '2 4'} />
          <text x={PAD.left - 10} y={y(tick) + 4} textAnchor="end" className={AXIS}>{format(tick)}</text>
        </g>
      ))}
    </>
  );
}

interface BarsProps {
  values: (number | undefined)[];
  labels: string[];
  format: (value: number) => string;
  height?: number;
  fill?: string;
  /** Fixed top of the scale, e.g. 1 for a similarity. */
  max?: number;
  /** A soft area through the bar tops with its line. */
  area?: boolean;
  /** A dashed mean with its value in the margin. */
  mean?: boolean;
  className?: string;
}

/** Vertical bars with a y axis, value on each bar, label under it. Undefined values leave a gap. */
export function Bars({ values, labels, format, height = 260, fill = 'var(--run)', max, area = false, mean = false, className }: BarsProps) {
  const [ref, W] = useWidth();
  const defined = values.filter((value): value is number => value !== undefined);
  const top = max ?? Math.max(0, ...defined) * 1.08;
  const average = defined.length > 0 ? defined.reduce((sum, value) => sum + value, 0) / defined.length : 0;
  const plotW = W - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const slot = values.length > 0 ? plotW / values.length : plotW;
  const bar = Math.min(88, slot * 0.62);
  const y = (value: number) => PAD.top + plotH - (top > 0 ? (value / top) * plotH : 0);
  const base = PAD.top + plotH;
  const centre = (index: number) => PAD.left + slot * index + slot / 2;
  const tops = values.map((value, index) => (value === undefined ? undefined : `${centre(index)},${y(value)}`));
  const firstDefined = values.findIndex((value) => value !== undefined);
  const lastDefined = values.length - 1 - [...values].reverse().findIndex((value) => value !== undefined);
  return (
    <div ref={ref} className="w-full">
      <svg width={W} height={height} viewBox={`0 0 ${W} ${height}`} className={cn('block', className)} role="img" aria-label={labels.map((label, index) => `${label} ${values[index] === undefined ? copy.unknown : format(values[index]!)}`).join(', ')}>
        <GridY ticks={evenTicks(top)} y={y} format={format} width={W} />
        {area && defined.length > 1 && firstDefined >= 0 ? (
          <g>
            <polygon points={`${centre(firstDefined)},${base} ${tops.filter(Boolean).join(' ')} ${centre(lastDefined)},${base}`} fill={fill} opacity={0.1} />
            <polyline points={tops.filter(Boolean).join(' ')} fill="none" stroke={fill} strokeWidth={1.5} strokeLinejoin="round" opacity={0.9} />
          </g>
        ) : null}
        {values.map((value, index) => {
          if (value === undefined) return <text key={index} x={centre(index)} y={height - 10} textAnchor="middle" className={AXIS}>{labels[index]}</text>;
          const x = centre(index) - bar / 2;
          return (
            <g key={index}>
              <rect x={x} y={y(value)} width={bar} height={Math.max(0, base - y(value))} fill={fill} rx={3} opacity={area ? 0.85 : 1} />
              <text x={centre(index)} y={y(value) - 6} textAnchor="middle" className="fill-foreground font-mono text-xs">{format(value)}</text>
              <text x={centre(index)} y={height - 10} textAnchor="middle" className={AXIS}>{labels[index]}</text>
            </g>
          );
        })}
        {mean && defined.length > 0 ? (
          <g>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(average)} y2={y(average)} stroke="var(--text)" strokeWidth={1} strokeDasharray="4 4" opacity={0.7} />
            <rect x={W - PAD.right - 92} y={y(average) - 20} width={92} height={18} rx={4} fill="var(--surface)" stroke="var(--border)" />
            <text x={W - PAD.right - 46} y={y(average) - 7} textAnchor="middle" className="fill-foreground font-mono text-xs">{copy.review.meanLine} {format(average)}</text>
          </g>
        ) : null}
      </svg>
    </div>
  );
}

interface Series {
  name: string;
  color: string;
  values: (number | undefined)[];
}

interface LinesProps {
  series: Series[];
  labels: string[];
  format: (value: number) => string;
  min: number;
  max: number;
  ticks?: number[];
  height?: number;
  /** Rolling-median window in points; raw values become faint dots behind the smoothed line. */
  smooth?: number;
  /** Draw a dashed least-squares line per series and name its slope in the legend (per step). */
  fit?: (slopePerStep: number, name: string) => string;
  /** Shade between two series (by index) with a label for the distance. */
  band?: { from: number; to: number; name: string };
}

/** Lines over an ordered axis with a legend, y ticks, optional smoothing, fit and a band. */
export function Lines({ series, labels, format, min, max, ticks, height = 320, smooth, fit, band }: LinesProps) {
  const [ref, W] = useWidth();
  const plotW = W - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const x = (index: number) => PAD.left + (labels.length > 1 ? (index / (labels.length - 1)) * plotW : plotW / 2);
  const y = (value: number) => PAD.top + plotH - ((value - min) / Math.max(1, max - min)) * plotH;
  const every = Math.max(1, Math.ceil(labels.length / 8));
  const toSegments = (values: (number | undefined)[]): string[] => {
    const segments: string[] = [];
    let current: string[] = [];
    values.forEach((value, index) => {
      if (value === undefined) {
        if (current.length) segments.push(current.join(' '));
        current = [];
      } else {
        current.push(`${x(index)},${y(value)}`);
      }
    });
    if (current.length) segments.push(current.join(' '));
    return segments;
  };
  const computed = series.map((entry) => ({
    entry,
    smoothed: smooth ? rollingMedian(entry.values, smooth) : undefined,
    trend: fit ? linearTrend(entry.values) : undefined,
  }));
  return (
    <div ref={ref} className="flex w-full flex-col gap-2">
      <svg width={W} height={height} viewBox={`0 0 ${W} ${height}`} className="block" role="img" aria-label={series.map((entry) => entry.name).join(', ')}>
        <GridY ticks={ticks ?? evenTicks(max - min).map((tick) => min + tick)} y={y} format={format} width={W} />
        {labels.map((label, index) => (index % every === 0 && label ? <text key={`${label}-${index}`} x={x(index)} y={height - 10} textAnchor="middle" className={AXIS}>{label}</text> : null))}
        {band ? (() => {
          const a = computed[band.from]!.smoothed ?? computed[band.from]!.entry.values;
          const b = computed[band.to]!.smoothed ?? computed[band.to]!.entry.values;
          const upper: string[] = [];
          const lower: string[] = [];
          a.forEach((value, index) => {
            const other = b[index];
            if (value !== undefined && other !== undefined) {
              upper.push(`${x(index)},${y(other)}`);
              lower.unshift(`${x(index)},${y(value)}`);
            }
          });
          return upper.length > 1 ? <polygon points={[...upper, ...lower].join(' ')} fill="var(--run)" opacity={0.08} /> : null;
        })() : null}
        {computed.map(({ entry, smoothed, trend }) => (
          <g key={entry.name}>
            {smoothed ? (
              <>
                {entry.values.map((value, index) => (value === undefined ? null : <circle key={index} cx={x(index)} cy={y(value)} r={2.5} fill={entry.color} opacity={0.35} />))}
                {toSegments(smoothed).map((points, index) => <polyline key={index} points={points} fill="none" stroke={entry.color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />)}
              </>
            ) : (
              <>
                {toSegments(entry.values).map((points, index) => <polyline key={index} points={points} fill="none" stroke={entry.color} strokeWidth={2} strokeLinejoin="round" />)}
                {entry.values.map((value, index) => (value === undefined ? null : <circle key={index} cx={x(index)} cy={y(value)} r={3} fill={entry.color} />))}
              </>
            )}
            {trend ? <line x1={x(0)} y1={y(trend.from)} x2={x(labels.length - 1)} y2={y(trend.to)} stroke={entry.color} strokeWidth={1.5} strokeDasharray="6 5" opacity={0.8} /> : null}
          </g>
        ))}
      </svg>
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
        {computed.map(({ entry, trend }) => (
          <span key={entry.name} className="inline-flex items-center gap-2">
            <span className="h-0.5 w-5" style={{ background: entry.color }} aria-hidden="true" />
            <span>{entry.name}{smooth ? ` · ${smooth}-day median` : ''}</span>
            {trend && fit ? <span className="inline-flex items-center gap-2 text-foreground"><span className="h-0 w-5 border-t border-dashed" style={{ borderColor: entry.color }} aria-hidden="true" />{fit(trend.slope, entry.name)}</span> : null}
          </span>
        ))}
        {band ? (() => {
          const distance = series[band.from]!.values.map((value, index) => {
            const other = series[band.to]!.values[index];
            return value === undefined || other === undefined ? undefined : other - value;
          });
          const trend = fit ? linearTrend(distance) : undefined;
          const med = median(distance.filter((value): value is number => value !== undefined));
          return (
            <span className="inline-flex items-center gap-2">
              <span className="h-3 w-5 rounded-sm bg-run/20" aria-hidden="true" />
              <span>{band.name}{med !== undefined ? ` · median ${format(med)}` : ''}</span>
              {trend && fit ? <span className="text-foreground">{fit(trend.slope, band.name)}</span> : null}
            </span>
          );
        })() : null}
      </div>
    </div>
  );
}

interface SharesProps {
  weeks: { label: string; shares: PlatformValues }[];
  height?: number;
}

/** One 100% stacked column per recorded week, platform colours, percentages where they fit. */
export function Shares({ weeks, height = 280 }: SharesProps) {
  const [ref, W] = useWidth();
  const shown = weeks.filter((week) => PLATFORMS.some((platform) => week.shares[platform] > 0));
  const plotW = W - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const slot = shown.length > 0 ? plotW / shown.length : plotW;
  const bar = Math.min(96, slot * 0.7);
  const every = Math.max(1, Math.ceil(shown.length / 12));
  return (
    <div ref={ref} className="flex w-full flex-col gap-2">
      <svg width={W} height={height} viewBox={`0 0 ${W} ${height}`} className="block" role="img" aria-label="Platform share per week">
        <GridY ticks={[0, 0.25, 0.5, 0.75, 1]} y={(tick) => PAD.top + plotH * (1 - tick)} format={(tick) => `${Math.round(tick * 100)}%`} width={W} />
        {shown.map((week, index) => {
          const x = PAD.left + slot * index + (slot - bar) / 2;
          let cursor = PAD.top + plotH;
          return (
            <g key={week.label}>
              {PLATFORMS.map((platform) => {
                const h = week.shares[platform] * plotH;
                cursor -= h;
                return h > 0 ? (
                  <g key={platform}>
                    <rect x={x} y={cursor} width={bar} height={h} fill={PLATFORM_FILL[platform]} />
                    {h >= 22 && bar >= 40 ? <text x={x + bar / 2} y={cursor + h / 2 + 4} textAnchor="middle" fill="#fff" className="font-mono text-xs font-medium">{Math.round(week.shares[platform] * 100)}%</text> : null}
                  </g>
                ) : null;
              })}
              {index % every === 0 ? <text x={x + bar / 2} y={height - 10} textAnchor="middle" className={AXIS}>{week.label}</text> : null}
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap gap-x-5 text-sm text-muted-foreground">
        {PLATFORMS.map((platform) => <span key={platform} className="inline-flex items-center gap-2"><Swatch kind={platform} />{copy.platforms[platform]}</span>)}
      </div>
    </div>
  );
}

interface ScatterProps {
  points: { x: number; y: number; label: string }[];
  xFormat: (value: number) => string;
  yFormat: (value: number) => string;
  xTicks: number[];
  yTicks: number[];
  yMin: number;
  yMax: number;
  height?: number;
  xName: string;
  yName: string;
}

/** Dots with labelled axes, median crosshairs with quadrant counts, a fitted line, a tooltip per dot. */
export function Scatter({ points, xFormat, yFormat, xTicks, yTicks, yMin, yMax, height = 340, xName, yName }: ScatterProps) {
  const [ref, W] = useWidth();
  const plotW = W - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const xMax = Math.max(1, ...xTicks, ...points.map((point) => point.x));
  const x = (value: number) => PAD.left + (value / xMax) * plotW;
  const y = (value: number) => PAD.top + plotH - ((value - yMin) / Math.max(1, yMax - yMin)) * plotH;
  const mx = median(points.map((point) => point.x));
  const my = median(points.map((point) => point.y));
  const quadrant = mx !== undefined && my !== undefined ? {
    lowLow: points.filter((point) => point.x <= mx && point.y <= my).length,
    highLow: points.filter((point) => point.x > mx && point.y <= my).length,
    lowHigh: points.filter((point) => point.x <= mx && point.y > my).length,
    highHigh: points.filter((point) => point.x > mx && point.y > my).length,
  } : undefined;
  const sortedByX = [...points].sort((a, b) => a.x - b.x);
  const fitted = linearTrendXY(sortedByX);
  return (
    <div ref={ref} className="flex w-full flex-col gap-2">
      <svg width={W} height={height} viewBox={`0 0 ${W} ${height}`} className="block overflow-visible" role="img" aria-label={`${yName} against ${xName}`}>
        <GridY ticks={yTicks} y={y} format={yFormat} width={W} />
        {xTicks.map((tick) => <text key={`x-${tick}`} x={x(tick)} y={height - 10} textAnchor="middle" className={AXIS}>{xFormat(tick)}</text>)}
        {mx !== undefined && my !== undefined && quadrant ? (
          <g>
            <line x1={x(mx)} x2={x(mx)} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--text)" strokeDasharray="4 4" opacity={0.5} />
            <line x1={PAD.left} x2={W - PAD.right} y1={y(my)} y2={y(my)} stroke="var(--text)" strokeDasharray="4 4" opacity={0.5} />
            <text x={x(mx) + 6} y={PAD.top + 12} className={AXIS}>median {xFormat(mx)}</text>
            <text x={W - PAD.right - 4} y={y(my) - 6} textAnchor="end" className={AXIS}>median {yFormat(my)}</text>
            <text x={PAD.left + 8} y={y(my) + 16} className="fill-muted-foreground font-mono text-xs">{quadrant.lowLow}</text>
            <text x={W - PAD.right - 8} y={y(my) + 16} textAnchor="end" className="fill-muted-foreground font-mono text-xs">{quadrant.highLow}</text>
            <text x={PAD.left + 8} y={y(my) - 8} className="fill-muted-foreground font-mono text-xs">{quadrant.lowHigh}</text>
            <text x={W - PAD.right - 8} y={y(my) - 8} textAnchor="end" className="fill-muted-foreground font-mono text-xs">{quadrant.highHigh}</text>
          </g>
        ) : null}
        {fitted && sortedByX.length > 1 ? <line x1={x(sortedByX[0]!.x)} y1={y(fitted.from)} x2={x(sortedByX[sortedByX.length - 1]!.x)} y2={y(fitted.to)} stroke="var(--run)" strokeWidth={1.5} strokeDasharray="6 5" opacity={0.9} /> : null}
        {points.map((point) => (
          <circle key={point.label} cx={x(point.x)} cy={y(point.y)} r={5} fill="var(--run)" opacity={0.8} stroke="var(--bg)" strokeWidth={1} className="cursor-default hover:opacity-100">
            <title>{`${point.label} · ${xName} ${xFormat(point.x)} · ${yName} ${yFormat(point.y)}`}</title>
          </circle>
        ))}
      </svg>
      <div className="flex flex-wrap gap-x-6 text-sm text-muted-foreground">
        <span>x · {xName}</span><span>y · {yName}</span><span>dashed · medians and the fitted line</span><span>corner numbers · days in each quadrant</span>
      </div>
    </div>
  );
}

interface WeekShapesProps {
  weeks: { label: string; hours: number[]; similarity?: number }[];
}

/** One row per week: 24 ink cells of active time by hour, the similarity to the row above at the end. */
export function WeekShapes({ weeks }: WeekShapesProps) {
  const max = Math.max(0, ...weeks.flatMap((week) => week.hours));
  const level = (ms: number) => (ms <= 0 || max <= 0 ? 0 : Math.max(1, Math.min(7, Math.ceil((ms / max) * 7))));
  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-[72px_minmax(0,1fr)_72px] items-center gap-x-3 text-xs text-muted-foreground">
        <span>week</span>
        <span className="grid grid-cols-24 gap-[3px]"><span className="col-span-6">0</span><span className="col-span-6">6</span><span className="col-span-6">12</span><span className="col-span-6 flex justify-between"><span>18</span><span>24</span></span></span>
        <span className="text-right">vs above</span>
      </div>
      {weeks.map((week) => (
        <div key={week.label} className="grid grid-cols-[72px_minmax(0,1fr)_72px] items-center gap-x-3">
          <span className="text-sm text-muted-foreground">{week.label}</span>
          <span className="grid h-7 grid-cols-24 gap-[3px]" role="img" aria-label={`${week.label}: active time by hour`}>
            {week.hours.map((ms, hour) => {
              const l = level(ms);
              return <span key={hour} className={cn('rounded-[2px]', l === 0 ? 'bg-border/60' : INK_BG[7 - l])} title={`${String(hour).padStart(2, '0')}:00`} />;
            })}
          </span>
          <span className="text-right font-mono text-sm">{week.similarity === undefined ? '' : week.similarity.toFixed(2)}</span>
        </div>
      ))}
    </div>
  );
}

interface DeltaProps {
  /** Signed minutes; undefined draws a dash. */
  minutes?: number;
  /** Scale for the bar, the largest absolute delta in the column. */
  scale: number;
}

/** A diverging bar around zero with the signed value, for table cells. Ink only, no grade. */
export function Delta({ minutes, scale }: DeltaProps) {
  if (minutes === undefined) return <span className="text-muted-foreground">—</span>;
  const share = scale > 0 ? Math.min(1, Math.abs(minutes) / scale) : 0;
  const rounded = Math.round(minutes);
  return (
    <span className="inline-flex items-center justify-end gap-2">
      <span className="relative h-2.5 w-24 rounded-sm bg-border/50" aria-hidden="true">
        <span className="absolute inset-y-0 left-1/2 w-px bg-muted-foreground" />
        <span className={cn('absolute inset-y-0 rounded-sm', rounded >= 0 ? 'left-1/2 bg-ink-3' : 'right-1/2 bg-ink-5')} style={{ width: `${share * 50}%` }} />
      </span>
      <span className="w-16 text-right font-mono">{rounded === 0 ? '0' : `${rounded > 0 ? '+' : '−'}${Math.abs(rounded)} min`}</span>
    </span>
  );
}
