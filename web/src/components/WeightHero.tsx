// Opening interactive Weight Canvas: renders exact specimen.bars (zero fabricated hashes),
// one visual channel per unit, honest reel-time copy, clamped 24h Clock with after-midnight wind-down line.

import { Fragment, useState } from 'react';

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
import { IconArrowDown, PlatformMark, type PlatformKey } from './icons';

const CLOCK_TICKS = ['00:00', '06:00', '12:00', '18:00', '24:00'];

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
      ? `One deep pull took ${pct}% of today’s reel time.`
      : `${pulls.length} deep pulls took ${pct}% of today’s reel time.`;
  }
  const rebounds = day.sittings.filter(
    (s, idx) => idx > 0 && s.startMin - (day.sittings[idx - 1]!.startMin + Math.round(day.sittings[idx - 1]!.wallSec / 60)) <= 15,
  ).length;
  if (rebounds >= 2) return `${day.sittings.length} short breaks, ${rebounds} quick rebounds.`;
  return `${day.sittings.length} short breaks, none over 15m.`;
}

/** Exact 1:1 inline SVG Spark-Strip built directly from sitting.bars (zero fabricated hash). */
function SparkStrip({ sitting }: { sitting: SpecimenSitting }) {
  const isPull = sitting.activeSec >= 900;
  const height = 16;
  const barW = 3.5;
  const gap = 2;
  const hopW = 1.5;

  let cursor = 0;
  const rects: { key: string; x: number; w: number; h: number; fill: string }[] = [];

  sitting.bars.forEach((bar, idx) => {
    if (bar.hop) {
      rects.push({ key: `hop-${idx}`, x: cursor, w: hopW, h: height, fill: 'var(--bedtime)' });
      cursor += hopW + gap;
    }
    const skip = bar.kind === 'skip';
    const frac = skip ? 0.28 : bar.kind === 'skim' ? 0.62 : 1;
    const fill = skip
      ? isPull ? 'var(--pull-skipped)' : 'var(--skipped)'
      : bar.kind === 'loop'
        ? 'var(--text)'
        : isPull ? 'var(--pull-watched)' : 'var(--watched)';
    rects.push({ key: `b-${idx}`, x: cursor, w: barW, h: Math.max(3, Math.round(frac * height)), fill });
    cursor += barW + gap;
  });

  const totalW = Math.max(1, cursor - gap);
  const renderW = Math.min(240, totalW);

  return (
    <svg
      width={renderW}
      height={height}
      viewBox={`0 0 ${totalW} ${height}`}
      preserveAspectRatio="none"
      className="block max-w-full shrink"
      role="img"
      aria-label={`${sitting.bars.length} reels: ${sitting.watchedCount} settled, ${sitting.fastSkips} fast skips under 3 seconds`}
    >
      {rects.map((bar) => (
        <rect key={bar.key} x={bar.x} y={height - bar.h} width={bar.w} height={bar.h} rx={0.5} fill={bar.fill} />
      ))}
    </svg>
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

  // Wrap post-midnight cutoffs (01:00..04:00) cleanly onto the 24h clock axis.
  const windDownClockPct = windDown > 0 ? ((windDown % 1440) / 1440) * 100 : undefined;

  return (
    <section id="canvas" className="flex flex-col gap-8 pb-16 pt-10 sm:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex max-w-[660px] flex-col gap-3">
          <h1 className="m-0 text-balance text-[42px] font-semibold leading-[1.03] tracking-[-0.03em] text-foreground sm:text-[58px]">
            See how reels actually sit in your day.
          </h1>
          <p className="m-0 max-w-[54ch] text-pretty text-base leading-relaxed text-muted-foreground sm:text-[17px]">
            A local Chrome extension for YouTube Shorts, Instagram Reels, and Facebook Reels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3.5">
          <a
            href="#install"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-foreground pl-5 pr-4 text-sm font-medium text-background no-underline transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.98] motion-reduce:transition-none"
          >
            <span>Install from source</span>
            <IconArrowDown className="shrink-0" />
          </a>
        </div>
      </div>

      {/* Interactive Weight Canvas specimen */}
      <div
        className="flex flex-col gap-5 rounded-[14px] border bg-raised p-5 sm:p-7"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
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
                    'h-7 cursor-pointer rounded-[6px] px-3 transition-colors duration-150 motion-reduce:transition-none',
                    active ? 'bg-raised font-medium text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {mode === 'weight' ? 'Weight' : '24h Clock'}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
            <SlidingValue
              value={formatSec(totalSec)}
              className="text-[46px] font-semibold tracking-tight text-foreground sm:text-[58px]"
            />
            <div className="flex flex-col gap-1">
              <TextMorph text={summaryFor(day)} className="text-sm font-medium text-foreground sm:text-base" />
              <span className={cn('text-xs text-muted-foreground', quietMode && 'opacity-75')}>
                Sample {day.dateLabel} ({deltaMin >= 0 ? `+${deltaMin}m` : `${deltaMin}m`} vs {day.weekdayMedianMin}m typical weekday)
              </span>
            </div>
          </div>

          <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground', quietMode && 'opacity-75')} aria-hidden="true">
            <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-[2px] bg-watched" />Break (&lt;15m)</span>
            <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-[2px] bg-pull-watched" />≥15m pull</span>
            {windDown > 0 ? <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-[2px] bg-bedtime" />Past {windDownLabel}</span> : null}
          </div>
        </div>

        {/* One unit per channel: ribbon width = active time, fill = break vs deep pull, bottom rail = platform */}
        {ribbonMode === 'weight' ? (
          <div className="flex w-full items-stretch gap-1.5" role="group" aria-label="Proportional sittings ribbon">
            {day.sittings.map((sitting) => {
              const share = Math.max(0.09, sitting.activeSec / Math.max(1, totalSec));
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
                    style={{ height: 96 }}
                    className={cn(
                      'relative flex w-full flex-col justify-end overflow-hidden rounded-[6px] ring-1 ring-inset ring-border transition-opacity duration-150 motion-reduce:transition-none',
                      isPull ? 'bg-pull-watched' : 'bg-watched',
                      isSelected ? 'opacity-100 ring-border-strong' : 'opacity-80 group-hover:opacity-100',
                    )}
                  >
                    {isLate ? <span className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[3px] bg-bedtime" aria-hidden="true" /> : null}
                    {sitting.hops > 0 ? (
                      <span className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-[1.5px] bg-raised/85" aria-hidden="true" />
                    ) : null}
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
            <div className="relative w-full overflow-hidden rounded-[8px] border bg-surface/50" style={{ height: 96 }} role="group" aria-label="24-hour clock sittings ribbon">
              <div className="pointer-events-none absolute inset-0 flex items-end" aria-hidden="true">
                {day.ghostHours.map((h, hour) => (
                  <span key={hour} className="flex-1 bg-foreground/[0.06]" style={{ height: `${Math.round(h * 0.72)}%` }} />
                ))}
              </div>
              {windDownClockPct !== undefined ? (
                <span
                  className="pointer-events-none absolute inset-y-0 z-10 w-[1.5px] bg-bedtime/85"
                  style={{ left: `${Math.min(99.5, windDownClockPct)}%` }}
                  aria-hidden="true"
                />
              ) : null}
              {day.sittings.map((sitting) => {
                const rawLeft = (sitting.startMin / 1440) * 100;
                const leftPct = Math.max(0, Math.min(98, rawLeft));
                const widthPct = Math.max(2, Math.min(100 - leftPct, (sitting.wallSec / 60 / 1440) * 100));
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
                      'absolute bottom-1 top-1 flex min-w-[14px] cursor-pointer flex-col justify-end overflow-hidden rounded-[4px] ring-1 ring-inset ring-border transition-opacity motion-reduce:transition-none',
                      isPull ? 'bg-pull-watched' : 'bg-watched',
                      isSelected ? 'z-20 ring-foreground opacity-100' : 'z-10 opacity-80 hover:opacity-100',
                    )}
                  >
                    {isLate ? <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-bedtime" aria-hidden="true" /> : null}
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
            <span className="text-xs text-muted-foreground">
              Shaded bars: typical weekday shape. Red line: {windDownLabel} cutoff.
            </span>
          </div>
        )}

        {/* Selected sitting detail + exact 1:1 Spark-Strip (reel count channel) */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[10px] bg-surface/65 px-4 py-3">
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <span className="font-mono">{formatMinClock(selected.startMin)}</span>
              <span className="text-muted-foreground">to</span>
              <span className="font-mono">{formatMinClock(selected.startMin + selected.wallSec / 60)}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-foreground" title={selected.platforms}>
              {selectedPlatforms.map((p, idx) => (
                <Fragment key={`${p}-${idx}`}>
                  {idx > 0 ? <span className="text-[11px] text-muted-foreground" aria-hidden="true">→</span> : null}
                  <PlatformMark platform={p} size={15} />
                </Fragment>
              ))}
              <span className="sr-only">{selected.platforms}</span>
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

        <SliderDetents
          label="Personal wind-down cutoff"
          options={WIND_DOWN_DETENTS}
          value={windDown}
          onChange={setWindDown}
        />
      </div>
    </section>
  );
}
