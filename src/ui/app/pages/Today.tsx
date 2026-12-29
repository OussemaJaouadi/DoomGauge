// Today view — The Weight Canvas v3: honest figure + 1-line summary, Weight <-> 24h Clock ribbon
// with 6% Ghost Weekday Baseline, Spark-Strip + Behavioral Signature bar, Quiet mode, and Day Markers.

import { useEffect, useState } from 'react';

import { DAY_MARKERS, formatWindDownLabel, type DayMarker, type DayMarkers } from '../../../shared/mirror';
import type { CircadianAnchor, WeekdayBaseline } from '../../analysis/baselines';
import { minutesPastWindDown, type DayWeight, type SittingWeight } from '../../analysis/weight';
import { copy } from '../../copy';
import { formatClock, formatDuration, formatPercent } from '../../format';
import { cn } from '../../lib/cn';
import { AnimatedNumber } from '../../motion';
import { SparkStrip } from '../SparkStrip';
import { sittingPlatformLabel, WeightRibbon, type RibbonMode } from '../WeightRibbon';
import { TodayColumns } from './TodayColumns';

interface TodayPageProps {
  day: DayWeight;
  week: DayWeight[];
  windDownMinutes: number;
  pullThresholdMs: number;
  ribbonMode: RibbonMode;
  quietMode: boolean;
  baseline?: WeekdayBaseline;
  circadian?: CircadianAnchor;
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
    const noun = day.pullsCount === 1 ? 'One deep pull' : `${day.pullsCount} pulls`;
    return `${noun} took ${formatPercent(day.pullShare)} of the day.`;
  }
  if (day.returns15 >= 3) {
    return `${day.breaksCount} short breaks, ${day.returns15} quick rebounds (≤15m).`;
  }
  const noun = day.breaksCount === 1 ? 'One short break' : `${day.breaksCount} short breaks`;
  return `${noun}, none over ${thresholdMin}m.`;
}

function signatureTokens(sitting: SittingWeight): string[] {
  const out: string[] = [];
  if (sitting.mutedShare >= 0.5) out.push(`muted ${formatPercent(sitting.mutedShare)}`);
  if (sitting.run.passes > 0) out.push(`${sitting.run.passes} passed`);
  if (sitting.longestBlur >= 5) out.push(`blur ×${sitting.longestBlur}`);
  if (sitting.loopCount > 0) out.push(`${sitting.loopCount} looped`);
  if (sitting.backCount > 0) out.push(`${sitting.backCount}× back`);
  if (sitting.run.endCause === 'closed') out.push('closed tab');
  if (sitting.switchBurst !== undefined && sitting.switchBurst >= 4) out.push(`${sitting.switchBurst} tab switches before`);
  if (sitting.returnedSameTab) out.push('returned to same tab');
  return out;
}

export function TodayPage({
  day,
  week,
  windDownMinutes,
  pullThresholdMs,
  ribbonMode,
  quietMode,
  baseline,
  circadian,
  markers,
  selectedSittingId,
  onSelectSitting,
  onRibbonMode,
  onToggleMarker,
  onSelectDate,
  onOpenSittings,
}: TodayPageProps) {
  const defaultId = day.longestPull?.run.id ?? day.sittings[day.sittings.length - 1]?.run.id;
  const [localId, setLocalId] = useState<string | undefined>(defaultId);
  const activeId = selectedSittingId ?? localId;

  useEffect(() => {
    setLocalId(day.longestPull?.run.id ?? day.sittings[day.sittings.length - 1]?.run.id);
  }, [day.date, day.longestPull?.run.id, day.sittings]);

  const handleSelect = (id: string) => {
    setLocalId(id);
    onSelectSitting(id);
  };

  const selected = day.sittings.find((s) => s.run.id === activeId) ?? day.sittings[day.sittings.length - 1];
  const windDownLabel = formatWindDownLabel(windDownMinutes);
  const selectedSpillMin = selected && selected.pastWindDown ? minutesPastWindDown(day.date, selected.run.end, windDownMinutes) : 0;
  const pullMin = Math.round(pullThresholdMs / 60_000);
  const activeMarker = markers[day.date];

  return (
    <div className="flex flex-col gap-9">
      <section className="flex flex-col gap-5">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <h1 className="m-0 font-mono text-[64px] font-semibold leading-none tracking-tight sm:text-[76px]">
              <AnimatedNumber value={day.totalMs} format={formatDuration} />
            </h1>
            <div className="flex flex-col gap-1">
              <p className="m-0 text-base text-muted-foreground">{summaryLine(day, pullThresholdMs)}</p>
              {!quietMode && baseline ? (
                <span className="font-mono text-xs text-muted-foreground">
                  Typical {new Date(day.date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short' })}: {formatDuration(baseline.medianTotalMs)} ({baseline.sampleDays}w median)
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-3" role="group" aria-label="Ribbon view">
              {(['weight', 'clock'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onRibbonMode(mode)}
                  aria-pressed={ribbonMode === mode}
                  className={cn(
                    'cursor-pointer border-b pb-0.5 font-mono transition-colors motion-reduce:transition-none',
                    ribbonMode === mode ? 'border-foreground text-foreground font-medium' : 'border-transparent hover:text-foreground',
                  )}
                >
                  {mode === 'weight' ? copy.ribbonModes.weight : copy.ribbonModes.clock}
                </button>
              ))}
            </div>
            {!quietMode ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1" aria-hidden="true">
                <span className="inline-flex items-center gap-1"><span className="inline-block h-[2px] w-2.5 bg-watched" />Settled</span>
                <span className="inline-flex items-center gap-1"><span className="inline-block h-[2px] w-2.5 bg-skipped" />&lt;3s</span>
                <span className="inline-flex items-center gap-1"><span className="inline-block h-[2px] w-2.5 bg-pull-watched" />≥{pullMin}m</span>
                {windDownMinutes > 0 ? <span className="inline-flex items-center gap-1"><span className="inline-block h-[2px] w-2.5 bg-bedtime" />Past {windDownLabel}</span> : null}
              </div>
            ) : null}
          </div>
        </div>

        <WeightRibbon day={day} selectedId={selected?.run.id} onSelect={handleSelect} height={quietMode ? 104 : 132} mode={ribbonMode} baseline={baseline} />

        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-y py-3.5 text-sm">
          {selected ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-xs sm:text-sm">
                <span className="font-medium text-foreground">{formatClock(selected.run.start)}–{formatClock(selected.run.end)}</span>
                <span className="font-sans text-foreground">{sittingPlatformLabel(selected)}</span>
                <span className="text-foreground">{formatDuration(selected.run.activeMs)}</span>
                <span className="text-muted-foreground">{selected.watchedCount} settled · {selected.fastSkips} &lt;3s</span>
                {selectedSpillMin > 0 ? <span className="text-bedtime">+{selectedSpillMin}m past {windDownLabel}</span> : null}
                <SparkStrip sitting={selected} height={14} />
              </div>
              {!quietMode && signatureTokens(selected).length > 0 ? (
                <span className="font-mono text-[11px] text-muted-foreground">{signatureTokens(selected).join(' · ')}</span>
              ) : null}
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">{copy.selectSittingHint}</span>
          )}
          <div className="flex items-center gap-5">
            <div className="flex items-center gap-2 text-[11px] text-muted-foreground" role="group" aria-label="Optional day context">
              {DAY_MARKERS.map((marker) => (
                <button
                  key={marker}
                  type="button"
                  onClick={() => onToggleMarker(day.date, marker)}
                  aria-pressed={activeMarker === marker}
                  className={cn(
                    'cursor-pointer border-b pb-0.5 transition-colors motion-reduce:transition-none',
                    activeMarker === marker ? 'border-foreground text-foreground font-medium' : 'border-transparent hover:text-foreground',
                  )}
                >
                  {copy.dayMarkers[marker]}
                </button>
              ))}
            </div>
            <button type="button" onClick={onOpenSittings} className="cursor-pointer text-xs text-muted-foreground transition-colors hover:text-foreground motion-reduce:transition-none">
              {copy.allSittings}
            </button>
          </div>
        </div>
      </section>

      {!quietMode ? (
        <TodayColumns
          day={day}
          week={week}
          windDownMinutes={windDownMinutes}
          pullThresholdMs={pullThresholdMs}
          circadian={circadian}
          markers={markers}
          onSelectDate={onSelectDate}
        />
      ) : null}
    </div>
  );
}
