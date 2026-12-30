// Today view — The Weight Canvas v3: honest figure + reel-time summary, Weight <-> 24h Clock ribbon,
// exact Spark-Strip, Quiet low-contrast lens (preserves all data), and optional Day Markers.

import { DAY_MARKERS, formatWindDownLabel, minutesPastWindDown, type DayMarker, type DayMarkers } from '../../../shared/mirror';
import type { CircadianAnchor, WeekdayBaseline } from '../../analysis/baselines';
import { isHuntingSitting, type DayFocusSummary } from '../../analysis/sittingState';
import type { SittingWeight } from '../../analysis/sittingWeight';
import type { DayWeight } from '../../analysis/weight';
import { copy } from '../../copy';
import { formatClock, formatDuration, formatPercent, formatWeekdayShort } from '../../format';
import { cn } from '../../lib/cn';
import { AnimatedNumber } from '../../motion';
import type { RibbonMode } from '../../settings';
import { DeltaBadge, PlatformTrail } from '../platformMarks';
import { SparkStrip } from '../SparkStrip';
import { WeightRibbon } from '../WeightRibbon';
import { TodayColumns } from './TodayColumns';

interface TodayPageProps {
  day: DayWeight;
  week: DayWeight[];
  windDownMinutes: number;
  pullThresholdMs: number;
  ribbonMode: RibbonMode;
  baseline?: WeekdayBaseline;
  circadian?: CircadianAnchor;
  focusSummary?: DayFocusSummary;
  markers: DayMarkers;
  selectedSittingId?: string;
  onSelectSitting: (id: string | undefined) => void;
  onRibbonMode: (mode: RibbonMode) => void;
  onToggleMarker: (date: string, marker: DayMarker) => void;
  onSelectDate: (date: string) => void;
  onOpenSittings: () => void;
}

function summaryLine(day: DayWeight, pullThresholdMs: number): string {
  if (day.totalMs === 0) return copy.noPlayback;
  const thresholdMin = Math.round(pullThresholdMs / 60_000);
  if (day.pullsCount > 0) {
    const noun = day.pullsCount === 1 ? '1 long sitting' : `${day.pullsCount} long sittings`;
    return `${noun} took ${formatPercent(day.pullShare)} of today’s reel time.`;
  }
  if (day.returns15 >= 3) {
    return `${day.breaksCount} short breaks, ${day.returns15} returns within 15m.`;
  }
  const noun = day.breaksCount === 1 ? '1 short break' : `${day.breaksCount} short breaks`;
  return `${noun}, none over ${thresholdMin}m.`;
}

function signatureTokens(sitting: SittingWeight): string[] {
  const out: string[] = [];
  if (sitting.mutedShare >= 0.5) out.push(`muted ${formatPercent(sitting.mutedShare)}`);
  if (sitting.run.passes > 0) out.push(`${sitting.run.passes} passed`);
  if (sitting.longestBlur >= 5) out.push(`${sitting.longestBlur} skips in a row`);
  if (sitting.loopCount > 0) out.push(`${sitting.loopCount} looped`);
  if (sitting.backCount > 0) out.push(`${sitting.backCount}× back`);
  if (sitting.run.endCause === 'closed') out.push('closed tab');
  if (sitting.switchBurst !== undefined && sitting.switchBurst >= 4) out.push(`${sitting.switchBurst} tab switches prior`);
  if (sitting.returnedSameTab) out.push('returned to same tab');
  return out;
}

export function TodayPage({
  day,
  week,
  windDownMinutes,
  pullThresholdMs,
  ribbonMode,
  baseline,
  circadian,
  focusSummary,
  markers,
  selectedSittingId,
  onSelectSitting,
  onRibbonMode,
  onToggleMarker,
  onSelectDate,
  onOpenSittings,
}: TodayPageProps) {
  const activeId = selectedSittingId ?? day.longestPull?.run.id ?? day.sittings[day.sittings.length - 1]?.run.id;
  const selected = day.sittings.find((s) => s.run.id === activeId) ?? day.sittings[day.sittings.length - 1];
  const tokens = selected ? signatureTokens(selected) : [];
  const windDownLabel = formatWindDownLabel(windDownMinutes);
  const selectedSpillMin = selected && selected.pastWindDown ? minutesPastWindDown(day.date, selected.run.end, windDownMinutes) : 0;
  const pullMin = Math.round(pullThresholdMs / 60_000);
  const activeMarker = markers[day.date];

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <h1 className="m-0 font-sans text-[54px] font-semibold leading-none tracking-[-0.035em] tabular-nums sm:text-[66px]">
              <AnimatedNumber value={day.totalMs} format={formatDuration} />
            </h1>
            <div className="flex flex-col gap-1">
              <p className="m-0 text-base text-muted-foreground">{summaryLine(day, pullThresholdMs)}</p>
              {baseline ? (
                <DeltaBadge
                  deltaMs={day.totalMs - baseline.medianTotalMs}
                  context={`typical ${formatWeekdayShort(day.date)} (${formatDuration(baseline.medianTotalMs)})`}
                />
              ) : null}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSittings}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/35 hover:text-foreground motion-reduce:transition-none"
          >
            {copy.allSittings}
          </button>
        </div>

        {/* Concentric coss-style Frame housing ribbon toolbar, proportional stage, and docked inspector */}
        <div className="rounded-[14px] border bg-accent/35 p-1.5">
          <div className="overflow-hidden rounded-[10px] border bg-background">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-accent/25 px-4 py-2.5 text-xs text-muted-foreground">
              <div className="inline-flex items-center gap-0.5 rounded-md border bg-accent/65 p-0.5" role="group" aria-label="Ribbon view">
                {(['weight', 'clock'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onRibbonMode(mode)}
                    aria-pressed={ribbonMode === mode}
                    className={cn(
                      'h-6 cursor-pointer rounded-[5px] px-2.5 text-xs transition-colors motion-reduce:transition-none',
                      ribbonMode === mode ? 'bg-background font-medium text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {mode === 'weight' ? copy.ribbonModes.weight : copy.ribbonModes.clock}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs" aria-hidden="true">
                <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-[2px] bg-watched" />Short break</span>
                {day.sittings.some((s) => isHuntingSitting(s)) ? (
                  <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-[2px] bg-hunting" />Rapid skipping</span>
                ) : null}
                <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-[2px] bg-pull-watched" />Long sitting (≥{pullMin}m)</span>
                {windDownMinutes > 0 ? <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-[2px] bg-bedtime" />Past {windDownLabel}</span> : null}
              </div>
            </div>

            <div className="p-4 sm:p-5">
              <WeightRibbon day={day} selectedId={selected?.run.id} onSelect={onSelectSitting} height={116} mode={ribbonMode} baseline={baseline} focusStretches={focusSummary?.stretches} />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5 border-t bg-accent/20 px-4 py-3 text-sm">
              {selected ? (
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs sm:text-sm">
                    <span className="font-mono font-medium text-foreground">{formatClock(selected.run.start)}–{formatClock(selected.run.end)}</span>
                    <PlatformTrail sitting={selected} />
                    <span className="font-medium tabular-nums text-foreground">{formatDuration(selected.run.activeMs)}</span>
                    <span className="tabular-nums text-muted-foreground">{selected.watchedCount} watched · {selected.fastSkips} skipped (&lt;3s)</span>
                    {selectedSpillMin > 0 ? <span className="font-medium tabular-nums text-bedtime">+{selectedSpillMin}m past {windDownLabel}</span> : null}
                    <SparkStrip sitting={selected} height={16} />
                  </div>
                  {tokens.length > 0 ? (
                    <span className="text-xs text-muted-foreground">
                      {tokens.join(' · ')}
                    </span>
                  ) : null}
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">{day.sittings.length > 0 ? copy.selectSittingHint : 'No sittings recorded for this day.'}</span>
              )}
              <div className="flex flex-wrap items-center gap-1.5 text-xs" role="group" aria-label="Optional day context">
                {DAY_MARKERS.map((marker) => (
                  <button
                    key={marker}
                    type="button"
                    onClick={() => onToggleMarker(day.date, marker)}
                    aria-pressed={activeMarker === marker}
                    className={cn(
                      'h-6 cursor-pointer rounded-full border px-2.5 transition-colors motion-reduce:transition-none',
                      activeMarker === marker
                        ? 'border-foreground bg-foreground font-medium text-background'
                        : 'border-border bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground',
                    )}
                  >
                    {copy.dayMarkers[marker]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <TodayColumns
        day={day}
        week={week}
        windDownMinutes={windDownMinutes}
        pullThresholdMs={pullThresholdMs}
        circadian={circadian}
        focusSummary={focusSummary}
        markers={markers}
        onSelectDate={onSelectDate}
      />
    </div>
  );
}
