// Opening interactive Weight Canvas: renders exact specimen.bars (zero fabricated hashes),
// one visual channel per unit, honest reel-time copy, clamped 24h Clock with after-midnight wind-down line.

import { m } from 'motion/react';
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

function spillCutFraction(sitting: SpecimenSitting, windDown: number): number | undefined {
  if (windDown <= 0) return undefined;
  const endMin = sitting.startMin + Math.round(sitting.wallSec / 60);
  if (endMin <= windDown) return undefined;
  if (sitting.startMin >= windDown) return 0;
  return Math.max(0.05, Math.min(0.95, (windDown - sitting.startMin) / Math.max(1, endMin - sitting.startMin)));
}

function summaryFor(day: SpecimenDay): string {
  const totalSec = day.sittings.reduce((sum, s) => sum + s.activeSec, 0);
  const pulls = day.sittings.filter((s) => s.activeSec >= 900);
  if (pulls.length > 0) {
    const pullSec = pulls.reduce((sum, s) => sum + s.activeSec, 0);
    const pct = Math.round((pullSec / Math.max(1, totalSec)) * 100);
    return pulls.length === 1
      ? `1 long sitting took ${pct}% of today’s reel time.`
      : `${pulls.length} long sittings took ${pct}% of today’s reel time.`;
  }
  const rebounds = day.sittings.filter(
    (s, idx) => idx > 0 && s.startMin - (day.sittings[idx - 1]!.startMin + Math.round(day.sittings[idx - 1]!.wallSec / 60)) <= 15,
  ).length;
  if (rebounds >= 2) return `${day.sittings.length} short breaks, ${rebounds} returns within 15m.`;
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
          <p className="m-0 max-w-[56ch] text-pretty text-base leading-relaxed text-muted-foreground sm:text-[17px]">
            A local browser extension for YouTube Shorts, Instagram Reels, and Facebook Reels — prebuilt for Chrome, Firefox, Edge, and Safari.
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <a
            href="#install"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-foreground pl-5 pr-4 text-sm font-medium text-background no-underline transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.98] motion-reduce:transition-none"
          >
            <span>Download extension</span>
            <IconArrowDown className="shrink-0" />
          </a>
          <span className="text-xs text-muted-foreground">
            Chrome · Firefox · Edge · Safari
          </span>
        </div>
      </div>

      {/* Concentric coss-style Frame wrapping the live Weight Canvas */}
      <div
        className="rounded-[18px] border bg-surface/75 p-1.5"
        style={{ boxShadow: 'var(--shadow-card)' }}
      >
        <div className="flex flex-col overflow-hidden rounded-[13px] border bg-raised">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-surface/55 px-4 py-3 sm:px-6">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-[9px] border bg-surface p-0.5" role="group" aria-label="Sample day scenarios">
              {SPECIMEN_DAYS.map((entry) => {
                const active = entry.id === dayId;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => switchDay(entry.id)}
                    aria-pressed={active}
                    className={cn(
                      'relative h-7 cursor-pointer rounded-[6px] px-3 text-xs transition-colors duration-150 motion-reduce:transition-none',
                      active ? 'font-medium text-background' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {active ? (
                      <m.span
                        layoutId="hero-scenario-pill"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-0 rounded-[6px] bg-foreground"
                        aria-hidden="true"
                      />
                    ) : null}
                    <span className="relative z-10">{entry.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="inline-flex items-center rounded-[9px] border bg-surface p-0.5 text-xs" role="group" aria-label="Ribbon projection">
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
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-0 rounded-[6px] bg-raised shadow-xs"
                        aria-hidden="true"
                      />
                    ) : null}
                    <span className="relative z-10">{mode === 'weight' ? 'Weight' : '24h Clock'}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-5 p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
                <SlidingValue
                  value={formatSec(totalSec)}
                  className="text-[46px] font-semibold tracking-[-0.035em] text-foreground sm:text-[58px]"
                />
                <div className="flex flex-col gap-1">
                  <TextMorph text={summaryFor(day)} className="text-sm font-medium text-foreground sm:text-base" />
                  <span className={cn('text-xs tabular-nums text-muted-foreground', quietMode && 'opacity-75')}>
                    Sample {day.dateLabel} · {deltaMin >= 0 ? `+${deltaMin}m` : `${deltaMin}m`} vs {day.weekdayMedianMin}m typical
                  </span>
                </div>
              </div>

              <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground', quietMode && 'opacity-75')} aria-hidden="true">
                <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-[2px] bg-watched" />Short break</span>
                <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-[2px] bg-pull-watched" />Long sitting (≥15m)</span>
                {windDown > 0 ? <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-[2px] bg-bedtime" />Past {windDownLabel}</span> : null}
              </div>
            </div>

            {/* One unit per channel: ribbon width = active time, fill = break vs deep pull, bottom rail = platform */}
            {ribbonMode === 'weight' ? (
              <div className="flex w-full items-stretch gap-2" role="group" aria-label="Proportional sittings ribbon">
                {day.sittings.map((sitting) => {
                  const share = Math.max(0.09, sitting.activeSec / Math.max(1, totalSec));
                  const isPull = sitting.activeSec >= 900;
                  const cutFrac = spillCutFraction(sitting, windDown);
                  const isLate = cutFrac !== undefined;
                  const isSelected = sitting.id === selected.id;
                  const platforms = parsePlatforms(sitting.platforms);
                  const showMeta = share >= 0.14;
                  return (
                    <button
                      key={sitting.id}
                      type="button"
                      onClick={() => setSelectedId(sitting.id)}
                      aria-pressed={isSelected}
                      aria-label={`${formatMinClock(sitting.startMin)}, ${sitting.platforms}, ${formatSec(sitting.activeSec)}`}
                      style={{ flex: `${share} 1 0%` }}
                      className="group flex min-w-[44px] cursor-pointer flex-col gap-2 text-left"
                    >
                      <span
                        style={{ height: 108, boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18)' }}
                        className={cn(
                          'relative flex w-full flex-col justify-between overflow-hidden rounded-[7px] transition-[opacity,box-shadow] duration-150 motion-reduce:transition-none',
                          isPull ? 'bg-pull-watched' : 'bg-watched',
                          isSelected
                            ? 'opacity-100 ring-2 ring-foreground ring-offset-2 ring-offset-raised'
                            : 'opacity-82 ring-1 ring-inset ring-black/15 group-hover:opacity-100',
                        )}
                      >
                        <span className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.08] via-transparent to-black/20" aria-hidden="true" />
                        {isLate ? (
                          <>
                            <span
                              className="pointer-events-none absolute inset-y-0 right-0 z-10 border-l border-bedtime/90"
                              style={{
                                left: `${Math.round(cutFrac * 100)}%`,
                                background: 'repeating-linear-gradient(-45deg, rgba(199,61,61,0.22) 0 4px, transparent 4px 9px)',
                              }}
                              aria-hidden="true"
                            />
                            <span
                              className="pointer-events-none absolute top-0 right-0 z-10 h-[3px] bg-bedtime"
                              style={{ left: `${Math.round(cutFrac * 100)}%` }}
                              aria-hidden="true"
                            />
                          </>
                        ) : null}
                        {sitting.hops > 0 ? (
                          <span className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-[1.5px] bg-white/75" aria-hidden="true" />
                        ) : null}

                        {showMeta ? (
                          <span className="relative z-10 flex items-center justify-between gap-1.5 px-2.5 pt-2.5" aria-hidden="true">
                            <span className="inline-flex items-center gap-1 rounded-[4px] bg-black/55 px-1.5 py-0.5 font-mono text-[11px] leading-none text-white">
                              <PlatformMark platform={platforms[0]!} size={11} />
                              <span>{formatMinClock(sitting.startMin)}</span>
                            </span>
                            {share >= 0.24 ? (
                              <span className="rounded-[4px] bg-black/50 px-1.5 py-0.5 text-[11px] leading-none text-white/95">
                                {sitting.bars.length} reels
                              </span>
                            ) : null}
                          </span>
                        ) : <span />}

                        <span className="relative z-10 flex h-[3px] w-full shrink-0" aria-hidden="true">
                          {platforms.map((p, idx) => (
                            <span key={`${p}-${idx}`} className="flex-1" style={{ background: platformCssColor(p) }} />
                          ))}
                        </span>
                      </span>
                      <span
                        className={cn(
                          'flex w-full items-baseline justify-between gap-1 truncate border-t-2 pt-1 text-xs tabular-nums transition-colors motion-reduce:transition-none',
                          isSelected
                            ? isPull ? 'border-pull-watched font-medium text-pull-watched' : 'border-foreground font-medium text-foreground'
                            : 'border-transparent text-muted-foreground group-hover:text-foreground',
                        )}
                      >
                        <span className="truncate">{formatSec(sitting.activeSec)}</span>
                        {share >= 0.18 ? <span className="text-[11px] opacity-65">{Math.round((sitting.activeSec / totalSec) * 100)}%</span> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex w-full flex-col gap-2">
                <div className="relative w-full overflow-hidden rounded-[8px] border bg-surface/50" style={{ height: 108 }} role="group" aria-label="24-hour clock sittings ribbon">
                  {([25, 50, 75] as const).map((pct) => (
                    <span key={pct} style={{ left: `${pct}%` }} className="pointer-events-none absolute inset-y-0 w-px bg-border/60" aria-hidden="true" />
                  ))}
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
                          'absolute bottom-1 top-1 flex min-w-[14px] cursor-pointer flex-col justify-end overflow-hidden rounded-[4px] ring-1 ring-inset ring-black/15 transition-opacity motion-reduce:transition-none',
                          isPull ? 'bg-pull-watched' : 'bg-watched',
                          isSelected ? 'z-20 ring-2 ring-foreground opacity-100' : 'z-10 opacity-80 hover:opacity-100',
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
                  Shaded: typical day · Red line: {windDownLabel}
                </span>
              </div>
            )}
          </div>

          {/* Docked sitting inspector + wind-down detent rail */}
          <div className="flex flex-col gap-4 border-t bg-surface/45 px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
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
                <span className="font-medium tabular-nums text-foreground">{formatSec(selected.activeSec)}</span>
                <SparkStrip sitting={selected} />
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-muted-foreground">
                <span>{selected.watchedCount} watched</span>
                <span>{selected.fastSkips} skipped (&lt;3s)</span>
                {selectedSpill > 0 ? (
                  <m.span
                    key={`${selected.id}-${windDown}`}
                    initial={{ scale: 1.06, opacity: 0.7 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.2 }}
                    className="rounded-[5px] border border-bedtime/30 bg-bedtime/10 px-1.5 py-0.5 font-medium text-bedtime"
                  >
                    +{selectedSpill}m past {windDownLabel}
                  </m.span>
                ) : null}
              </div>
            </div>

            <div className="border-t pt-3.5">
              <SliderDetents
                label="Personal wind-down cutoff"
                options={WIND_DOWN_DETENTS}
                value={windDown}
                onChange={setWindDown}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
