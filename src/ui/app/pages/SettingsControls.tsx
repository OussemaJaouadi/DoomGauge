// Purpose-built Settings controls: tactile Switch, SegmentedControl, WindDownDial with empirical
// median marker, and visual MirrorModeCards showing where each in-page overlay sits.

import type { ReactNode } from 'react';

import { DEFAULT_MIRROR_CONFIG, WIND_DOWN_MINUTES, formatWindDownLabel, type MirrorMode, type TrackedPlatforms, type WindDownMinutes } from '../../../shared/mirror';
import { PLATFORMS } from '../../../shared/visit';
import { windDownTrackPct } from '../../analysis/sittingState';
import { copy } from '../../copy';
import { formatMinutes } from '../../format';
import { cn } from '../../lib/cn';
import { PlatformIcon } from '../platformMarks';

export function Switch({ checked, label, onChange }: { checked: boolean; label: string; onChange: (next: boolean) => void }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none',
        checked ? 'border-foreground bg-foreground' : 'border-border bg-accent',
      )}
    >
      <span className={cn('pointer-events-none block h-4 w-4 rounded-full transition-transform duration-150 motion-reduce:transition-none', checked ? 'translate-x-[22px] bg-background' : 'translate-x-[3px] bg-muted-foreground')} />
    </button>
  );
}

export interface SegmentOption<T extends string | number> {
  value: T;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
}

export function SegmentedControl<T extends string | number>({
  options, value, onChange, ariaLabel, disabled,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  disabled?: boolean;
}) {
  return (
    <div role="group" aria-label={ariaLabel} className={cn('inline-flex flex-wrap items-center gap-0.5 rounded-md border bg-accent/65 p-0.5', disabled && 'opacity-50')}>
      {options.map((opt) => {
        const isDisabled = disabled || opt.disabled;
        return (
          <button
            key={String(opt.value)} type="button" disabled={isDisabled} aria-pressed={opt.value === value} onClick={() => onChange(opt.value)}
            className={cn(
              'inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[5px] px-2.5 text-xs tabular-nums transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none',
              opt.value === value ? 'bg-background font-medium text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {opt.icon}<span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

const ACTIVE_WIND_DOWN = WIND_DOWN_MINUTES.filter((m): m is Exclude<WindDownMinutes, 0> => m > 0);

export function WindDownDial({
  value,
  medianLastMin,
  onChange,
}: {
  value: WindDownMinutes;
  medianLastMin?: number;
  onChange: (next: WindDownMinutes) => void;
}) {
  const enabled = value > 0;
  const activeIndex = enabled ? Math.max(0, ACTIVE_WIND_DOWN.indexOf(value as Exclude<WindDownMinutes, 0>)) : 2;
  const medianPct = medianLastMin !== undefined ? windDownTrackPct(medianLastMin) : undefined;

  return (
    <div className="flex w-full max-w-[420px] flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <span className={cn('font-mono text-base font-medium tabular-nums', enabled ? 'text-foreground' : 'text-muted-foreground')}>
            {enabled ? formatWindDownLabel(value) : 'Off'}
          </span>
          {medianLastMin !== undefined ? (
            <span className="text-xs tabular-nums text-bedtime">
              usual {formatMinutes(medianLastMin)}
            </span>
          ) : null}
        </div>
        <Switch
          checked={enabled}
          label="Enable wind-down cutoff"
          onChange={(on) => onChange(on ? DEFAULT_MIRROR_CONFIG.windDownMinutes : 0)}
        />
      </div>

      <div className={cn('relative flex flex-col gap-1.5 pt-1 transition-opacity duration-150 motion-reduce:transition-none', !enabled && 'pointer-events-none opacity-35')}>
        <div className="relative flex h-5 items-center">
          <div className="h-1 w-full rounded-full bg-accent" />
          <div
            className="pointer-events-none absolute left-0 h-1 rounded-full bg-foreground"
            style={{ width: `${(activeIndex / (ACTIVE_WIND_DOWN.length - 1)) * 100}%` }}
          />
          {medianPct !== undefined ? (
            <span
              className="pointer-events-none absolute top-0.5 h-4 w-[2px] -translate-x-1/2 rounded-full bg-bedtime"
              style={{ left: `${medianPct}%` }}
              title={`14d median last reel: ${formatMinutes(medianLastMin!)}`}
            />
          ) : null}
          <input
            type="range"
            min={0}
            max={ACTIVE_WIND_DOWN.length - 1}
            step={1}
            value={activeIndex}
            disabled={!enabled}
            aria-label="Wind-down cutoff hour"
            aria-valuetext={formatWindDownLabel(value)}
            onChange={(e) => onChange(ACTIVE_WIND_DOWN[Number(e.target.value)]!)}
            className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
          <span
            className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-foreground bg-background shadow-xs peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2"
            style={{ left: `${(activeIndex / (ACTIVE_WIND_DOWN.length - 1)) * 100}%` }}
          />
        </div>
        <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
          {(['22:00', '23:00', '00:00', '02:00', '04:00'] as const).map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

const MIRROR_CARDS: { mode: MirrorMode; title: string; detail: string }[] = [
  { mode: 'off', title: 'Off', detail: 'No overlay on reels' },
  { mode: 'doorway', title: 'Brief pulse', detail: 'Shows 2.8s on skip streak or switch' },
  { mode: 'counter', title: 'Counter', detail: 'Corner pill readout' },
  { mode: 'edge', title: 'Edge bar', detail: 'Thin bar along right edge' },
];

function MirrorThumb({ mode, active }: { mode: MirrorMode; active: boolean }) {
  return (
    <div className={cn('relative h-10 w-14 shrink-0 overflow-hidden rounded-[4px] border bg-accent/50', active && 'border-foreground/50')}>
      <div className="absolute inset-x-2 top-2 h-1 rounded-full bg-border" />
      <div className="absolute inset-x-2 top-4 h-1 w-6 rounded-full bg-border/70" />
      {mode === 'off' ? <div className="absolute inset-0 flex items-center justify-center font-mono text-[10px] text-muted-foreground">—</div> : null}
      {mode === 'doorway' ? <div className="absolute inset-x-2.5 bottom-2 h-2 rounded-[2px] bg-foreground/85" /> : null}
      {mode === 'counter' ? <div className="absolute right-1.5 top-1.5 rounded-[2px] bg-foreground px-1 py-0.5 font-mono text-[7px] leading-none text-background">12m</div> : null}
      {mode === 'edge' ? <div className="absolute bottom-0 right-0 top-0 w-[3px] bg-pull-watched" /> : null}
    </div>
  );
}

export function PlatformToggles({ value, onChange }: { value: TrackedPlatforms; onChange: (next: TrackedPlatforms) => void }) {
  return (
    <div role="group" aria-label="Tracked platforms" className="flex flex-wrap items-center gap-2">
      {PLATFORMS.map((p) => {
        const enabled = value[p];
        return (
          <button
            key={p}
            type="button"
            aria-pressed={enabled}
            onClick={() => onChange({ ...value, [p]: !enabled })}
            className={cn(
              'inline-flex h-8 cursor-pointer items-center gap-2 rounded-md border px-3 text-xs transition-colors duration-150 motion-reduce:transition-none',
              enabled ? 'border-foreground/35 bg-background font-medium text-foreground shadow-xs' : 'border-border bg-accent/40 text-muted-foreground opacity-65 hover:opacity-100 hover:text-foreground',
            )}
          >
            <PlatformIcon platform={p} size={13} />
            <span>{copy.platforms[p]}</span>
            <span className={cn('ml-0.5 text-[11px]', enabled ? 'text-foreground' : 'text-muted-foreground/50')} aria-hidden="true">{enabled ? '✓' : '—'}</span>
          </button>
        );
      })}
    </div>
  );
}

export function MirrorModeCards({ value, onChange }: { value: MirrorMode; onChange: (next: MirrorMode) => void }) {
  return (
    <div role="group" aria-label="In-page Reel Mirror mode" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      {MIRROR_CARDS.map((card) => {
        const active = value === card.mode;
        return (
          <button
            key={card.mode}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(card.mode)}
            className={cn(
              'flex cursor-pointer flex-col items-start gap-2 rounded-md border p-3 text-left transition-colors duration-150 motion-reduce:transition-none',
              active ? 'border-foreground bg-accent/55' : 'border-border bg-transparent hover:border-foreground/40 hover:bg-accent/25',
            )}
          >
            <MirrorThumb mode={card.mode} active={active} />
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-medium text-foreground">{card.title}</span>
              <span className="text-[11px] leading-snug text-muted-foreground">{card.detail}</span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
