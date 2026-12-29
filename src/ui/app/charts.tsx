// Hand-written SVG charts for Trends: round duration ticks, accessible value summaries,
// responsive mobile tick density, and zero dead chart exports.

import { useEffect, useRef, useState } from 'react';

import { PLATFORMS, type PlatformValues } from '../../shared/visit';
import { median } from '../analysis/classify';
import { rollingMedian } from '../analysis/weeks';
import { copy } from '../copy';
import { PLATFORM_FILL, Swatch } from '../glyphs';
import { cn } from '../lib/cn';

const FALLBACK_W = 1000;
const PAD = { left: 60, right: 16, top: 24, bottom: 32 };
const AXIS = 'fill-muted-foreground font-mono text-xs';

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

/** Round-number ticks for a duration axis in ms: 1, 2, 5, 10, 15, 30, 60 or 120 minutes. */
export function durationTicks(maxMs: number): number[] {
  const steps = [60_000, 120_000, 300_000, 600_000, 900_000, 1_800_000, 3_600_000, 7_200_000];
  const step = steps.find((candidate) => maxMs / candidate <= 5) ?? steps[steps.length - 1]!;
  const ticks: number[] = [];
  for (let value = 0; value <= maxMs + step * 0.01; value += step) ticks.push(value);
  if (ticks[ticks.length - 1]! < maxMs) ticks.push(ticks[ticks.length - 1]! + step);
  return ticks;
}

function GridY({ ticks, y, format, width }: { ticks: number[]; y: (value: number) => number; format: (value: number) => string; width: number }) {
  return (
    <>
      {ticks.map((tick, index) => (
        <g key={tick}>
          <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--border)" strokeDasharray={index === 0 ? undefined : '2 4'} />
          <text x={PAD.left - 8} y={y(tick) + 4} textAnchor="end" className={AXIS}>{format(tick)}</text>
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
  max?: number;
  mean?: boolean;
  /** Use round minute ticks (durationTicks) instead of fractional percentages of max. */
  durationAxis?: boolean;
  className?: string;
}

export function Bars({ values, labels, format, height = 260, fill = 'var(--run)', max, mean = false, durationAxis = false, className }: BarsProps) {
  const [ref, W] = useWidth();
  const defined = values.filter((value): value is number => value !== undefined);
  const rawMax = max ?? Math.max(0, ...defined);
  const ticks = durationAxis && rawMax > 0 ? durationTicks(rawMax) : evenTicks(rawMax * 1.08);
  const top = Math.max(rawMax * 1.05, ticks[ticks.length - 1] ?? 1);
  const average = defined.length > 0 ? defined.reduce((sum, value) => sum + value, 0) / defined.length : 0;
  const plotW = W - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const slot = values.length > 0 ? plotW / values.length : plotW;
  const bar = Math.min(84, slot * 0.6);
  const y = (value: number) => PAD.top + plotH - (top > 0 ? (value / top) * plotH : 0);
  const base = PAD.top + plotH;
  const centre = (index: number) => PAD.left + slot * index + slot / 2;
  const compact = W < 440;

  return (
    <div ref={ref} className="w-full">
      <svg width={W} height={height} viewBox={`0 0 ${W} ${height}`} className={cn('block', className)} role="img" aria-label={labels.map((label, index) => `${label} ${values[index] === undefined ? copy.unknown : format(values[index]!)}`).join(', ')}>
        <GridY ticks={ticks} y={y} format={format} width={W} />
        {values.map((value, index) => {
          if (value === undefined) return <text key={index} x={centre(index)} y={height - 10} textAnchor="middle" className={AXIS}>{labels[index]}</text>;
          const x = centre(index) - bar / 2;
          return (
            <g key={index}>
              <rect x={x} y={y(value)} width={bar} height={Math.max(0, base - y(value))} fill={fill} rx={3} />
              {!compact ? <text x={centre(index)} y={y(value) - 6} textAnchor="middle" className="fill-foreground font-mono text-xs">{format(value)}</text> : null}
              <text x={centre(index)} y={height - 10} textAnchor="middle" className={AXIS}>{labels[index]}</text>
            </g>
          );
        })}
        {mean && defined.length > 0 ? (
          <g>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(average)} y2={y(average)} stroke="var(--text)" strokeWidth={1} strokeDasharray="4 4" opacity={0.7} />
            <rect x={W - PAD.right - 104} y={y(average) - 20} width={104} height={18} rx={4} fill="var(--surface)" stroke="var(--border)" />
            <text x={W - PAD.right - 52} y={y(average) - 7} textAnchor="middle" className="fill-foreground font-mono text-xs">{copy.review.meanLine} {format(average)}</text>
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
  smooth?: number;
  band?: { from: number; to: number; name: string };
}

export function Lines({ series, labels, format, min, max, ticks, height = 300, smooth, band }: LinesProps) {
  const [ref, W] = useWidth();
  const plotW = W - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const x = (index: number) => PAD.left + (labels.length > 1 ? (index / (labels.length - 1)) * plotW : plotW / 2);
  const y = (value: number) => PAD.top + plotH - ((value - min) / Math.max(1, max - min)) * plotH;
  const maxTicks = W < 460 ? 4 : 8;
  const every = Math.max(1, Math.ceil(labels.length / maxTicks));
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
  }));
  const summaryAria = series
    .map((entry) => {
      const nums = entry.values.filter((v): v is number => v !== undefined);
      const med = median(nums);
      return med !== undefined ? `${entry.name} median ${format(med)}` : entry.name;
    })
    .join('; ');

  return (
    <div ref={ref} className="flex w-full flex-col gap-2">
      <svg width={W} height={height} viewBox={`0 0 ${W} ${height}`} className="block" role="img" aria-label={summaryAria}>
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
        {computed.map(({ entry, smoothed }) => (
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
          </g>
        ))}
      </svg>
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
        {computed.map(({ entry }) => (
          <span key={entry.name} className="inline-flex items-center gap-2">
            <span className="h-0.5 w-5" style={{ background: entry.color }} aria-hidden="true" />
            <span>{entry.name}{smooth ? ` (${smooth}-day median)` : ''}</span>
          </span>
        ))}
        {band ? (() => {
          const distance = series[band.from]!.values.map((value, index) => {
            const other = series[band.to]!.values[index];
            return value === undefined || other === undefined ? undefined : other - value;
          });
          const med = median(distance.filter((value): value is number => value !== undefined));
          return (
            <span className="inline-flex items-center gap-2">
              <span className="h-3 w-5 rounded-sm bg-run/20" aria-hidden="true" />
              <span>{band.name}{med !== undefined ? ` (median ${format(med)})` : ''}</span>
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

export function Shares({ weeks, height = 260 }: SharesProps) {
  const [ref, W] = useWidth();
  const shown = weeks.filter((week) => PLATFORMS.some((platform) => week.shares[platform] > 0));
  const plotW = W - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const slot = shown.length > 0 ? plotW / shown.length : plotW;
  const bar = Math.min(92, slot * 0.68);
  const every = Math.max(1, Math.ceil(shown.length / (W < 460 ? 5 : 10)));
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
                    {h >= 22 && bar >= 38 ? <text x={x + bar / 2} y={cursor + h / 2 + 4} textAnchor="middle" fill="var(--on-accent)" className="font-mono text-xs font-medium">{Math.round(week.shares[platform] * 100)}%</text> : null}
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
