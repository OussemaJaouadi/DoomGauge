// Small hand-written SVG glyphs shared by the popup tiles and the review page. Colours come
// from tokens; nothing here encodes good or bad. Every glyph scales with its container and eases
// into its value: arcs draw, bars grow, dots slide.

import { PLATFORMS, type Platform, type PlatformValues } from '../shared/visit';
import type { Baseline } from './analysis/baseline';
import { position } from './analysis/baseline';
import { Tooltip, TooltipContent, TooltipTrigger } from './components/tooltip';
import { copy } from './copy';
import { cn } from './lib/cn';

export const PLATFORM_BG: Record<Platform, string> = { youtube: 'bg-youtube', instagram: 'bg-instagram', facebook: 'bg-facebook' };
export const PLATFORM_FILL: Record<Platform, string> = {
  youtube: 'var(--platform-youtube)',
  instagram: 'var(--platform-instagram)',
  facebook: 'var(--platform-facebook)',
};
/** Strongest first, matching the token order. */
export const INK_BG = ['bg-ink-1', 'bg-ink-2', 'bg-ink-3', 'bg-ink-4', 'bg-ink-5', 'bg-ink-6', 'bg-ink-7'];

export type SwatchKind = Platform | 'run' | 'night' | 'ink';

const SWATCH_BG: Record<SwatchKind, string> = { ...PLATFORM_BG, run: 'bg-run', night: 'bg-night', ink: 'bg-muted-foreground' };

export function Swatch({ kind, className }: { kind: SwatchKind; className?: string }) {
  return <span className={cn('swatch', SWATCH_BG[kind], className)} aria-hidden="true" />;
}

interface DonutProps {
  values: PlatformValues;
  label: string;
  center?: string;
  className?: string;
  stroke?: number;
}

/** Platform shares as arcs of one ring. Square; sized by the container. Arcs draw in on mount. */
export function Donut({ values, label, center, className, stroke = 10 }: DonutProps) {
  const size = 100;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const total = PLATFORMS.reduce((sum, platform) => sum + values[platform], 0);
  let offset = 0;
  const arcs = PLATFORMS.flatMap((platform) => {
    if (total === 0 || values[platform] <= 0) return [];
    const arc = { platform, length: (values[platform] / total) * c, offset };
    offset += arc.length;
    return [arc];
  });
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={cn('h-auto w-full', className)} role="img" aria-label={label}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border)" strokeWidth={stroke} />
      {arcs.map((arc) => (
        <circle
          key={arc.platform}
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={PLATFORM_FILL[arc.platform]}
          strokeWidth={stroke}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          strokeDasharray={`${arc.length} ${c}`}
          strokeDashoffset={-arc.offset}
          className="transition-[stroke-dasharray,stroke-dashoffset] duration-500 motion-reduce:transition-none"
        />
      ))}
      {center ? <text x="50%" y="50%" dy="0.35em" textAnchor="middle" className="fill-foreground text-lg font-medium">{center}</text> : null}
    </svg>
  );
}

interface RingProps {
  fraction: number;
  label: string;
  center?: string;
  className?: string;
  stroke?: number;
}

/** One share as a filled arc in the night hue. */
export function Ring({ fraction, label, center, className, stroke = 10 }: RingProps) {
  const size = 100;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const length = Math.min(1, Math.max(0, fraction)) * c;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={cn('h-auto w-full', className)} role="img" aria-label={label}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border)" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--night)"
        strokeWidth={stroke}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        strokeDasharray={`${length} ${c}`}
        className="transition-[stroke-dasharray] duration-500 motion-reduce:transition-none"
      />
      {center ? <text x="50%" y="50%" dy="0.35em" textAnchor="middle" className="fill-foreground text-lg font-medium">{center}</text> : null}
    </svg>
  );
}

interface MiniBarsProps {
  values: number[];
  label: string;
  height?: number;
  fill?: string;
  className?: string;
}

/** Plain columns, one per value, scaled to the largest. Bars grow from the base, left to right. */
export function MiniBars({ values, label, height = 70, fill = 'var(--run)', className }: MiniBarsProps) {
  const width = 150;
  const max = Math.max(0, ...values);
  const gap = values.length > 12 ? 1.5 : 3;
  const barWidth = values.length > 0 ? (width - gap * (values.length - 1)) / values.length : 0;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className={cn('w-full', className)} style={{ height }} role="img" aria-label={label}>
      {values.map((value, index) => {
        const h = max > 0 ? (value / max) * (height - 2) : 0;
        return <rect key={index} x={index * (barWidth + gap)} y={height - h} width={barWidth} height={h} fill={fill} className="transition-[y,height] duration-300 motion-reduce:transition-none" />;
      })}
      <line x1={0} y1={height - 0.5} x2={width} y2={height - 0.5} stroke="var(--border)" />
    </svg>
  );
}

interface DotLineProps {
  values: number[];
  max: number;
  marker?: number;
  label: string;
  height?: number;
  className?: string;
}

const MAX_DOTS = 80;

function sampleValues(values: number[]): number[] {
  if (values.length <= MAX_DOTS) {
    return values;
  }
  const step = (values.length - 1) / (MAX_DOTS - 1);
  return Array.from({ length: MAX_DOTS }, (_, index) => values[Math.round(index * step)]!);
}

/** Every value as a dot on one line, with an optional median tick (sampled at scale). */
export function DotLine({ values, max, marker, label, height = 44, className }: DotLineProps) {
  const width = 300;
  const pad = 6;
  const x = (value: number) => pad + (max > 0 ? Math.min(1, value / max) : 0) * (width - pad * 2);
  const mid = height / 2;
  const shown = sampleValues(values);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={cn('h-auto w-full', className)} role="img" aria-label={label}>
      <line x1={pad} y1={mid} x2={width - pad} y2={mid} stroke="var(--border)" />
      {shown.map((value, index) => <circle key={index} cx={x(value)} cy={mid} r={3.5} fill="var(--run)" opacity={0.8} />)}
      {marker !== undefined ? <line x1={x(marker)} x2={x(marker)} y1={mid - 10} y2={mid + 10} stroke="var(--text)" strokeWidth={2} /> : null}
    </svg>
  );
}

interface DumbbellProps {
  from: number;
  to: number;
  min: number;
  max: number;
  fromLabel?: string;
  toLabel?: string;
  label: string;
  className?: string;
}

/** First third (hollow) to last third (filled) on a shared scale. The filled dot travels from the hollow one. */
export function Dumbbell({ from, to, min, max, fromLabel, toLabel, label, className }: DumbbellProps) {
  const pos = (value: number) => (max > min ? ((value - min) / (max - min)) * 100 : 50);
  const a = Math.min(100, Math.max(0, pos(from)));
  const b = Math.min(100, Math.max(0, pos(to)));
  const left = Math.min(a, b);
  return (
    <span className={cn('relative block h-6 w-full', className)} role="img" aria-label={label}>
      <span className="absolute top-[11px] h-0.5 bg-run transition-[left,width] duration-300 motion-reduce:transition-none" style={{ left: `calc(${left}% + 5px)`, width: `calc(${Math.abs(b - a)}% - 10px)` }} />
      <span className="absolute top-1.5 size-3 -translate-x-1/2 rounded-full border-2 border-run bg-background" style={{ left: `${a}%` }} />
      <span className="absolute top-1.5 size-3 -translate-x-1/2 rounded-full bg-run transition-[left] duration-300 motion-reduce:transition-none" style={{ left: `${b}%` }} />
      {fromLabel ? <span className={cn('absolute top-0.5 text-xs leading-5', a <= b ? '-translate-x-[calc(100%+10px)]' : 'translate-x-[10px]')} style={{ left: `${a}%` }}>{fromLabel}</span> : null}
      {toLabel ? <span className={cn('absolute top-0.5 text-xs leading-5', a <= b ? 'translate-x-[10px]' : '-translate-x-[calc(100%+10px)]')} style={{ left: `${b}%` }}>{toLabel}</span> : null}
    </span>
  );
}

interface BaselineBarProps {
  value?: number;
  baseline?: Baseline;
  /** Spoken and tooltip text, e.g. "baseline 24m to 41m". */
  label: string;
  className?: string;
}

/** A thin track for the owner's own range with a dot for the current value. Never coloured. */
export function BaselineBar({ value, baseline, label, className }: BaselineBarProps) {
  if (baseline === undefined || value === undefined) {
    return <span className={cn('block h-2.5 w-full', className)} aria-label={copy.baseline.none} />;
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={cn('relative block h-2.5 w-full cursor-default', className)} role="img" aria-label={label} tabIndex={-1}>
          <span className="absolute inset-x-0 top-1 h-0.5 bg-border" />
          <span className="absolute top-[1px] size-2 -translate-x-1/2 rounded-full bg-foreground transition-[left] duration-300 motion-reduce:transition-none" style={{ left: `${position(value, baseline) * 100}%` }} />
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
