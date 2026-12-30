// Purpose-built Behavioral BI SVG visuals (Part 1):
// 1. Sitting Survival Curve (drop-off knee), 2. 7x24 Vulnerability Matrix (state-colored).

import type { MatrixCell, SurvivalCurve, VulnerabilityMatrix } from '../analysis/patterns';
import type { SittingState } from '../analysis/sittingState';
import { formatPercent } from '../format';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS_TICKS = [0, 6, 12, 18, 23];
const MIN_PATTERN_SITTINGS = 6;

const STATE_FILL: Record<SittingState, string> = {
  tunnel: 'var(--pull-watched)',
  hunting: 'var(--hunting)',
  fragmented: 'var(--bedtime)',
  clean: 'var(--watched)',
};

const STATE_NAME: Record<SittingState, string> = {
  tunnel: 'long sitting',
  hunting: 'rapid skip',
  fragmented: 'return',
  clean: 'short break',
};

/** Step-down Kaplan-Meier curve showing % of sittings still running past minute m. */
export function SurvivalChart({ curve }: { curve: SurvivalCurve }) {
  if (curve.totalRuns < MIN_PATTERN_SITTINGS) {
    return (
      <p className="m-0 py-6 text-xs text-muted-foreground">
        Needs at least {MIN_PATTERN_SITTINGS} sittings to plot a duration curve (currently {curve.totalRuns}).
      </p>
    );
  }
  const W = 540;
  const H = 200;
  const pad = { left: 42, right: 16, top: 18, bottom: 28 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const maxMin = Math.max(1, curve.points[curve.points.length - 1]?.minute ?? 25);
  const x = (m: number) => pad.left + (m / maxMin) * plotW;
  const y = (share: number) => pad.top + plotH * (1 - share);

  const stepPts: string[] = [];
  curve.points.forEach((pt, idx) => {
    const px = x(pt.minute);
    const py = y(pt.remainingShare);
    if (idx > 0) stepPts.push(`${px.toFixed(1)},${y(curve.points[idx - 1]!.remainingShare).toFixed(1)}`);
    stepPts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
  });
  const areaPts = `${x(0)},${y(0)} ${stepPts.join(' ')} ${x(maxMin)},${y(0)}`;
  const medianMin = curve.points.find((p) => p.remainingShare <= 0.5)?.minute;
  const p75Min = curve.points.find((p) => p.remainingShare <= 0.25)?.minute;
  const markerMin = curve.kneeMin ?? (medianMin && medianMin > 0 ? medianMin : undefined);
  const flipLabel = markerMin !== undefined && markerMin > maxMin * 0.78;

  return (
    <div className="flex flex-col gap-2">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full"
        role="img"
        aria-label={
          curve.kneeMin !== undefined && curve.endBeforeKneeShare !== undefined && curve.tunnelAfterKneeShare !== undefined
            ? `${formatPercent(curve.endBeforeKneeShare)} of sittings end before ${curve.kneeMin} minutes; past ${curve.kneeMin} minutes, ${formatPercent(curve.tunnelAfterKneeShare)} become long sittings`
            : `Sitting duration curve across ${curve.totalRuns} sittings`
        }
      >
        {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
          <g key={tick}>
            <line x1={pad.left} x2={W - pad.right} y1={y(tick)} y2={y(tick)} stroke="var(--border)" strokeDasharray={tick === 0 ? undefined : '2 4'} />
            <text x={pad.left - 8} y={y(tick) + 3.5} textAnchor="end" className="fill-muted-foreground font-mono text-[10px]">
              {Math.round(tick * 100)}%
            </text>
          </g>
        ))}

        {[0, 5, 10, 15, 20, 25].filter((m) => m <= maxMin).map((m) => (
          <text key={m} x={x(m)} y={H - 8} textAnchor="middle" className="fill-muted-foreground font-mono text-[10px]">{m}m</text>
        ))}

        <polygon points={areaPts} fill="var(--pull-watched)" opacity={0.12} />
        <polyline points={stepPts.join(' ')} fill="none" stroke="var(--pull-watched)" strokeWidth={2} />

        {markerMin !== undefined ? (
          <g>
            <line
              x1={x(markerMin)} x2={x(markerMin)} y1={pad.top} y2={y(0)}
              stroke={curve.kneeMin !== undefined ? 'var(--bedtime)' : 'var(--text-muted)'}
              strokeWidth={curve.kneeMin !== undefined ? 1.25 : 1}
              strokeDasharray="3 3"
              opacity={curve.kneeMin !== undefined ? 1 : 0.65}
            />
            <text
              x={x(markerMin) + (flipLabel ? -5 : 5)}
              y={pad.top + 11}
              textAnchor={flipLabel ? 'end' : 'start'}
              className={curve.kneeMin !== undefined ? 'fill-bedtime font-mono text-[10px] font-medium' : 'fill-muted-foreground font-mono text-[10px]'}
            >
              {curve.kneeMin !== undefined ? `drop-off ${markerMin}m` : `median ${markerMin}m`}
            </text>
          </g>
        ) : null}
      </svg>

      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
        {curve.kneeMin !== undefined && curve.tunnelAfterKneeShare !== undefined ? (
          <span>
            Past <strong className="text-foreground">{curve.kneeMin}m</strong> →{' '}
            <strong className="text-pull-watched">{formatPercent(curve.tunnelAfterKneeShare)}</strong> long sittings
          </span>
        ) : (
          <span>
            50% end by <strong className="text-foreground">{medianMin ?? 0}m</strong>
            {p75Min !== undefined ? <> · 75% by <strong className="text-foreground">{p75Min}m</strong></> : null}
          </span>
        )}
        <span>{curve.totalRuns} sittings</span>
      </div>
    </div>
  );
}

/** 7x24 Weekday x Hour Vulnerability Matrix: tile size = frequency, pigment = dominant sitting pattern. */
export function VulnerabilityMatrixChart({ matrix }: { matrix: VulnerabilityMatrix }) {
  const totalSittings = matrix.cells.reduce((sum, c) => sum + c.count, 0);
  if (totalSittings < MIN_PATTERN_SITTINGS) {
    return (
      <p className="m-0 py-6 text-xs text-muted-foreground">
        Needs at least {MIN_PATTERN_SITTINGS} sittings to map weekday and hour patterns (currently {totalSittings}).
      </p>
    );
  }
  const W = 540;
  const H = 188;
  const pad = { left: 36, right: 8, top: 8, bottom: 24 };
  const cellW = (W - pad.left - pad.right) / 24;
  const cellH = (H - pad.top - pad.bottom) / 7;
  const cellTitle = (c: MatrixCell) =>
    `${WEEKDAYS[c.weekday]} ${String(c.hour).padStart(2, '0')}:00 · ${c.count} ${c.count === 1 ? 'sitting' : 'sittings'} (${STATE_NAME[c.dominant]})`;

  return (
    <div className="flex flex-col gap-2.5">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full"
        role="img"
        aria-label={
          matrix.peak
            ? `Weekday by hour sitting matrix. Peak window: ${WEEKDAYS[matrix.peak.weekday]} at ${String(matrix.peak.hour).padStart(2, '0')}:00 (${matrix.peak.count} sittings)`
            : 'Weekday by hour sitting matrix'
        }
      >
        {WEEKDAYS.map((day, row) => (
          <text key={day} x={pad.left - 8} y={pad.top + row * cellH + cellH / 2 + 3.5} textAnchor="end" className="fill-muted-foreground font-mono text-[10px]">
            {day}
          </text>
        ))}

        {matrix.cells.map((cell) => {
          const cx = pad.left + cell.hour * cellW;
          const cy = pad.top + cell.weekday * cellH;
          if (cell.count === 0) {
            return <rect key={`${cell.weekday}-${cell.hour}`} x={cx + 2} y={cy + 2} width={cellW - 4} height={cellH - 4} rx={2} fill="var(--border)" opacity={0.35} />;
          }
          const intensity = matrix.maxCount > 0 ? cell.count / matrix.maxCount : 0;
          const scale = 0.45 + intensity * 0.55;
          const rw = (cellW - 3) * scale;
          const rh = (cellH - 3) * scale;
          return (
            <rect key={`${cell.weekday}-${cell.hour}`} x={cx + (cellW - rw) / 2} y={cy + (cellH - rh) / 2} width={rw} height={rh} rx={2.5} fill={STATE_FILL[cell.dominant]} opacity={0.45 + intensity * 0.55}>
              <title>{cellTitle(cell)}</title>
            </rect>
          );
        })}

        {HOURS_TICKS.map((h) => (
          <text key={h} x={pad.left + h * cellW + cellW / 2} y={H - 6} textAnchor="middle" className="fill-muted-foreground font-mono text-[10px]">
            {String(h).padStart(2, '0')}
          </text>
        ))}
      </svg>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-3.5" aria-hidden="true">
          <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-pull-watched" />Long sitting</span>
          <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-[2px]" style={{ background: 'var(--hunting)' }} />Rapid skip</span>
          <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-bedtime" />Return</span>
          <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-watched" />Short break</span>
        </div>
        {matrix.peak ? (
          <span className="font-mono text-[11px]">
            Peak: {WEEKDAYS[matrix.peak.weekday]} {String(matrix.peak.hour).padStart(2, '0')}:00 ({matrix.peak.count}×)
          </span>
        ) : null}
      </div>
    </div>
  );
}
