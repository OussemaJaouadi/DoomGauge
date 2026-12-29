// Hand-written SVG line chart for circadian first/last reel drift (zero dead chart exports).

import { useEffect, useRef, useState } from 'react';

import { median } from '../analysis/classify';
import { rollingMedian } from '../analysis/weeks';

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

export function Lines({ series, labels, format, min, max, ticks, height = 280, smooth, band }: LinesProps) {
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
