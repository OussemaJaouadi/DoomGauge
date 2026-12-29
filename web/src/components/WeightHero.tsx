// Opening Daylight Instrument hero: tactile elevated Weight Canvas with color-coded platform rails,
// signed weekday delta, clean 1-line sitting inspection, working Weight <-> 24h Clock toggle, and DSPS rail.

import { m } from 'motion/react';
import { Fragment, useMemo, useState } from 'react';

import {
  SPECIMEN_DAYS,
  WIND_DOWN_DETENTS,
  formatMinClock,
  formatSec,
  type SpecimenDay,
  type SpecimenSitting,
} from '../data/specimen';
import { cn } from '../lib/cn';
import { SliderDetents, SlidingValue, TextMorph } from './craft';
import { IconArrowDown, IconArrowUpRight, PlatformMark, type PlatformKey } from './icons';

const CLOCK_TICKS = ['00:00', '06:00', '12:00', '18:00', '24:00'];
const REPO_URL = 'https://github.com/OussemaJaouadi/DoomGauge';

function parsePlatforms(label: string): PlatformKey[] {
  const out: PlatformKey[] = [];
  if (label.includes('YT') || label.includes('YouTube')) out.push('youtube');
  if (label.includes('IG') || label.includes('Instagram')) out.push('instagram');
  if (label.includes('FB') || label.includes('Facebook')) out.push('facebook');
  return out.length > 0 ? out : ['youtube'];
}

function platformCssColor(p: PlatformKey): string {
  return p === 'youtube' ? 'var(--platform-youtube)' : p === 'instagram' ? 'var(--platform-instagram)' : 'var(--platform-facebook)';
}

function spillMinutes(sitting: SpecimenSitting, windDown: number): number {
  if (windDown <= 0) return 0;
  const endMin = sitting.startMin + Math.round(sitting.wallSec / 60);
  if (endMin <= windDown) return 0;
  return Math.max(0, endMin - Math.max(sitting.startMin, windDown));
}

function summaryFor(day: SpecimenDay): string {
  const totalSec = day.sittings.reduce((sum, s) => sum + s.activeSec, 0);
  const pulls = day.sittings.filter((s) => s.activeSec >= 900);
  if (pulls.length > 0) {
    const pullSec = pulls.reduce((sum, s) => sum + s.activeSec, 0);
    const pct = Math.round((pullSec / Math.max(1, totalSec)) * 100);
    return pulls.length === 1
      ? `One deep pull took ${pct}% of the day.`
      : `${pulls.length} deep pulls took ${pct}% of the day.`;
  }
  const rebounds = day.sittings.filter((s, idx) => idx > 0 && s.startMin - (day.sittings[idx - 1]!.startMin + Math.round(day.sittings[idx - 1]!.wallSec / 60)) <= 15).length;
  if (rebounds >= 2) return `${day.sittings.length} short breaks, ${rebounds} quick rebounds.`;
  return `${day.sittings.length} short breaks, none over 15m.`;
}

function SparkStrip({ sitting }: { sitting: SpecimenSitting }) {
  const isPull = sitting.activeSec >= 900;
  const bars = useMemo(() => {
    const total = Math.min(34, Math.max(6, sitting.watchedCount + sitting.fastSkips));
    const skipRatio = sitting.fastSkips / Math.max(1, sitting.watchedCount + sitting.fastSkips);
    const out: { skip: boolean; height: number; hop: boolean }[] = [];
    for (let i = 0; i < total; i++) {
      const hash = ((i * 29 + sitting.activeSec) % 100) / 100;
      const skip = hash < skipRatio;
      const height = skip ? 30 : hash > 0.78 ? 100 : 65;
      out.push({ skip, height, hop: sitting.hops > 0 && i === Math.floor(total / 2) });
    }
    return out;
  }, [sitting]);

  return (
    <span
      className="inline-flex h-4 items-end gap-[2px]"
      role="img"
      aria-label={`${sitting.watchedCount} settled reels, ${sitting.fastSkips} fast skips under 3 seconds`}
    >
      {bars.map((bar, idx) => (
        <span key={idx} className="inline-flex h-full items-end gap-[2px]">
          {bar.hop ? <span className="h-full w-[1.5px] bg-bedtime/85" aria-hidden="true" /> : null}
          <span className="flex h-full w-[3.5px] flex-col justify-end">
            <span
              className={cn(
                'block w-full rounded-[0.5px]',
                bar.skip
                  ? isPull ? 'bg-pull-skipped' : 'bg-skipped'
                  : isPull ? 'bg-pull-watched' : 'bg-watched',
              )}
              style={{ height: `${bar.height}%` }}
            />
          </span>
        </span>
      ))}
    </span>
  );
}

export function WeightHero({ quietMode }: { quietMode: boolean }) {
  const [dayId, setDayId] = useState<SpecimenDay['id']>('heavy');
  const [ribbonMode, setRibbonMode] = useState<'weight' | 'clock'>('weight');
  const [windDown, setWindDown] = useState<number>(23 * 60);

  const day = SPECIMEN_DAYS.find((d) => d.id === dayId) ?? SPECIMEN_DAYS[0]!;
  const [selectedId, setSelectedId] = useState<string>(day.sittings[2]?.id ?? day.sittings[0]!.id);

  const switchDay = (nextId: SpecimenDay['id']) => {
    setDayId(nextId);
    const nextDay = SPECIMEN_DAYS.find((d) => d.id === nextId) ?? SPECIMEN_DAYS[0]!;
    const longest = [...nextDay.sittings].sort((a, b) => b.activeSec - a.activeSec)[0]!;
    setSelectedId(longest.id);
  };

  const selected = day.sittings.find((s) => s.id === selectedId) ?? day.sittings[0]!;
  const totalSec = day.sittings.reduce((sum, s) => sum + s.activeSec, 0);
  const deltaMin = Math.round(totalSec / 60) - day.weekdayMedianMin;
  const windDownLabel = WIND_DOWN_DETENTS.find((d) => d.value === windDown)?.label ?? '23:00';
  const selectedSpill = spillMinutes(selected, windDown);
  const selectedPlatforms = parsePlatforms(selected.platforms);

  return (
    <section id="canvas" className="flex flex-col gap-8 pb-16 pt-10 sm:pt-12">
      {/* Editorial opening: calm scale, plain language, zero dev-tool cliché */}
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex max-w-[660px] flex-col gap-3">
          <h1 className="m-0 text-balance text-[42px] font-semibold leading-[1.03] tracking-[-0.03em] text-foreground sm:text-[58px]">
            See your reels without losing the clock.
          </h1>
          <p className="m-0 max-w-[54ch] text-pretty text-base leading-relaxed text-muted-foreground sm:text-[17px]">
            Quiet local Chrome telemetry for YouTube, Instagram, and Facebook Reels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <a
            href="#install"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-foreground pl-5 pr-4 text-sm font-medium text-background no-underline transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.98] motion-reduce:transition-none"
          >
            <span>Install from source</span>
            <IconArrowDown className="shrink-0" />
          </a>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="group inline-flex h-11 items-center gap-1.5 rounded-full border border-border-strong bg-raised px-4 text-sm font-medium text-foreground no-underline transition-[background-color,transform] duration-150 hover:bg-[var(--hover-surface)] active:scale-[0.98] motion-reduce:transition-none"
          >
            <span>GitHub</span>
            <IconArrowUpRight className="shrink-0 text-muted-foreground transition-transform duration-150 group-hover:-translate-y-px group-hover:translate-x-px motion-reduce:transition-none" />
          </a>
        </div>
      </div>

      {/* Tactile Raised Instrument Chassis */}
      <div
        className="flex flex-col gap-5 rounded-[14px] border bg-raised p-5 sm:p-7"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        {/* Top Instrument Controls: Scenario Switcher + Segmented Weight / 24h Clock Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Sample day scenarios">
            {SPECIMEN_DAYS.map((entry) => {
              const active = entry.id === dayId;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => switchDay(entry.id)}
                  aria-pressed={active}
                  className={cn(
                    'h-8 cursor-pointer rounded-[8px] px-3 text-xs transition-[background-color,color,transform] duration-150 active:scale-[0.98] motion-reduce:transition-none',
                    active
                      ? 'bg-foreground font-medium text-background'
                      : 'bg-surface/80 text-muted-foreground hover:bg-surface hover:text-foreground',
                  )}
                >
                  {entry.label}
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center rounded-[8px] bg-surface p-1 text-xs" role="group" aria-label="Ribbon projection">
            {(['weight', 'clock'] as const).map((mode) => {
              const active = mode === ribbonMode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setRibbonMode(mode)}
                  aria-pressed={active}
                  className={cn(
                    'relative h-7 cursor-pointer rounded-[6px] px-3 transition-colors duration-150 motion-reduce:transition-none',
                    active ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {active ? (
                    <m.span
                      layoutId="hero-mode-pill"
                      className="absolute inset-0 rounded-[6px] bg-raised shadow-xs"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    />
                  ) : null}
                  <span className="relative z-10">{mode === 'weight' ? 'Weight' : '24h Clock'}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Hero Readout + Signed Delta + Legend */}
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
            <SlidingValue
              value={formatSec(totalSec)}
              className="text-[46px] font-semibold tracking-tight text-foreground sm:text-[58px]"
            />
            <div className="flex flex-col gap-1">
              <TextMorph text={summaryFor(day)} className="text-sm font-medium text-foreground sm:text-base" />
              <span className={cn('text-xs text-muted-foreground transition-opacity motion-reduce:transition-none', quietMode && 'opacity-0')}>
                Sample {day.dateLabel} ({deltaMin >= 0 ? `+${deltaMin}m` : `${deltaMin}m`} vs {day.weekdayMedianMin}m typical weekday)
              </span>
            </div>
          </div>

          <div
            className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground transition-opacity motion-reduce:transition-none', quietMode && 'opacity-0')}
            aria-hidden="true"
          >
            <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-[2px] bg-watched" />Settled</span>
            <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-[2px] bg-skipped" />&lt;3s skip</span>
            <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-[2px] bg-pull-watched" />≥15m pull</span>
            {windDown > 0 ? <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-[2px] bg-bedtime" />Past {windDownLabel}</span> : null}
          </div>
        </div>

        {/* Weight vs 24h Clock Ribbon — inset frame + bottom color-coded platform rail */}
        {ribbonMode === 'weight' ? (
          <div className="flex w-full items-stretch gap-1.5" role="group" aria-label="Proportional sittings ribbon">
            {day.sittings.map((sitting) => {
              const share = Math.max(0.08, sitting.activeSec / Math.max(1, totalSec));
              const isPull = sitting.activeSec >= 900;
              const isLate = spillMinutes(sitting, windDown) > 0;
              const isSelected = sitting.id === selected.id;
              const platforms = parsePlatforms(sitting.platforms);
              return (
                <button
                  key={sitting.id}
                  type="button"
                  onClick={() => setSelectedId(sitting.id)}
                  aria-pressed={isSelected}
                  aria-label={`${formatMinClock(sitting.startMin)}, ${sitting.platforms}, ${formatSec(sitting.activeSec)}`}
                  style={{ flex: `${share} 1 0%` }}
                  className="group flex min-w-[44px] cursor-pointer flex-col gap-1.5 text-left"
                >
                  <span
                    style={{ height: 100 }}
                    className={cn(
                      'relative flex w-full flex-col justify-end overflow-hidden rounded-[6px] ring-1 ring-inset ring-border transition-opacity duration-150 motion-reduce:transition-none',
                      isPull ? 'bg-pull-skipped' : 'bg-skipped',
                      isSelected ? 'opacity-100 ring-border-strong' : 'opacity-85 group-hover:opacity-100',
                    )}
                  >
                    {isLate ? <span className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[3px] bg-bedtime" aria-hidden="true" /> : null}
                    {sitting.hops > 0 ? (
                      <span className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-[1.5px] bg-raised/85" aria-hidden="true" />
                    ) : null}
                    <span
                      className={cn('block w-full', isPull ? 'bg-pull-watched' : 'bg-watched')}
                      style={{ height: `${Math.round(sitting.watchedShare * 100)}%` }}
                      aria-hidden="true"
                    />
                    <span className="flex h-[3px] w-full shrink-0" aria-hidden="true">
                      {platforms.map((p, idx) => (
                        <span key={`${p}-${idx}`} className="flex-1" style={{ background: platformCssColor(p) }} />
                      ))}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'block w-full truncate border-t-2 pt-1 font-mono text-xs transition-colors motion-reduce:transition-none',
                      isSelected
                        ? isPull ? 'border-pull-watched font-medium text-pull-watched' : 'border-foreground font-medium text-foreground'
                        : 'border-transparent text-muted-foreground group-hover:text-foreground',
                    )}
                  >
                    {formatSec(sitting.activeSec)}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex w-full flex-col gap-2">
            <div className="relative w-full rounded-[8px] border bg-surface/50" style={{ height: 100 }} role="group" aria-label="24-hour clock sittings ribbon">
              <div className="pointer-events-none absolute inset-0 flex items-end overflow-hidden rounded-[8px]" aria-hidden="true">
                {day.ghostHours.map((h, hour) => (
                  <span key={hour} className="flex-1 bg-foreground/[0.06]" style={{ height: `${Math.round(h * 0.72)}%` }} />
                ))}
              </div>
              {windDown > 0 && windDown <= 24 * 60 ? (
                <span
                  className="pointer-events-none absolute inset-y-0 z-10 w-[1.5px] bg-bedtime/80"
                  style={{ left: `${(windDown / 1440) * 100}%` }}
                  aria-hidden="true"
                />
              ) : null}
              {day.sittings.map((sitting) => {
                const leftPct = (sitting.startMin / 1440) * 100;
                const widthPct = Math.max(2, (sitting.wallSec / 60 / 1440) * 100);
                const isPull = sitting.activeSec >= 900;
                const isLate = spillMinutes(sitting, windDown) > 0;
                const isSelected = sitting.id === selected.id;
                const platforms = parsePlatforms(sitting.platforms);
                return (
                  <button
                    key={sitting.id}
                    type="button"
                    onClick={() => setSelectedId(sitting.id)}
                    aria-pressed={isSelected}
                    aria-label={`${formatMinClock(sitting.startMin)}, ${sitting.platforms}, ${formatSec(sitting.activeSec)}`}
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    className={cn(
                      'absolute bottom-1 top-1 flex min-w-[24px] cursor-pointer flex-col justify-end overflow-hidden rounded-[4px] ring-1 ring-inset ring-border transition-opacity motion-reduce:transition-none',
                      isPull ? 'bg-pull-skipped' : 'bg-skipped',
                      isSelected ? 'z-20 ring-foreground opacity-100' : 'z-10 opacity-85 hover:opacity-100',
                    )}
                  >
                    {isLate ? <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-bedtime" aria-hidden="true" /> : null}
                    <span
                      className={cn('block w-full', isPull ? 'bg-pull-watched' : 'bg-watched')}
                      style={{ height: `${Math.round(sitting.watchedShare * 100)}%` }}
                      aria-hidden="true"
                    />
                    <span className="flex h-[3px] w-full shrink-0" aria-hidden="true">
                      {platforms.map((p, idx) => (
                        <span key={`${p}-${idx}`} className="flex-1" style={{ background: platformCssColor(p) }} />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex w-full justify-between px-1 font-mono text-xs text-muted-foreground">
              {CLOCK_TICKS.map((tick) => <span key={tick}>{tick}</span>)}
            </div>
          </div>
        )}

        {/* Single Clean Inspection Line (zero 3-line telemetry soup) */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[10px] bg-surface/65 px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <span className="font-mono">{formatMinClock(selected.startMin)}</span>
              <span className="text-muted-foreground">to</span>
              <span className="font-mono">{formatMinClock(selected.startMin + selected.wallSec / 60)}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              {selectedPlatforms.map((p, idx) => (
                <Fragment key={`${p}-${idx}`}>
                  {idx > 0 ? <span className="text-muted-foreground" aria-hidden="true">→</span> : null}
                  <PlatformMark platform={p} size={14} />
                </Fragment>
              ))}
              <span className="ml-0.5">{selected.platforms}</span>
            </span>
            <span className="font-mono text-foreground">{formatSec(selected.activeSec)}</span>
            <SparkStrip sitting={selected} />
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted-foreground">
            <span>{selected.watchedCount} settled</span>
            <span>{selected.fastSkips} &lt;3s</span>
            {selectedSpill > 0 ? <span className="font-medium text-bedtime">+{selectedSpill}m past {windDownLabel}</span> : null}
          </div>
        </div>

        {/* Live DSPS Wind-Down Detent Rail */}
        <SliderDetents
          label="Personal wind-down cutoff"
          hint="Drag for late schedules"
          options={WIND_DOWN_DETENTS}
          value={windDown}
          onChange={setWindDown}
        />
      </div>
    </section>
  );
}
