// Purpose-built Behavioral BI SVG visuals (Part 2):
// 3. Multi-platform Entry->Active Flow, 4. Next-Day Late-Night Skip Strip.

import type { TrackedPlatforms } from '../../shared/mirror';
import type { Platform } from '../../shared/visit';
import type { NextDayTax, PlatformFlow } from '../analysis/patterns';
import { copy } from '../copy';
import { formatDuration, formatPercent } from '../format';
import { platformColor, PlatformIcon } from './platformMarks';

const ROW_GAP = 48;
const ROW_TOP = 24;

/** Multi-platform Entry -> Active Flow diagram: left = first app opened, ribbons = mid-sitting switches, right = active/long-sitting share. */
export function PlatformFlowChart({ flow, trackedPlatforms }: { flow: PlatformFlow; trackedPlatforms?: TrackedPlatforms }) {
  const visibleNodes = trackedPlatforms
    ? flow.nodes.filter((n) => trackedPlatforms[n.platform] || n.activeMs > 0 || n.entries > 0)
    : flow.nodes;
  const nodes = visibleNodes.length > 0 ? visibleNodes : flow.nodes;
  const rowY = new Map<Platform, number>(nodes.map((n, idx) => [n.platform, ROW_TOP + idx * ROW_GAP]));
  const flowH = Math.max(ROW_TOP * 2, ROW_TOP * 2 + (nodes.length - 1) * ROW_GAP);
  const visibleLinks = flow.links.filter((l) => rowY.has(l.from) && rowY.has(l.to));
  const hasPulls = nodes.some((n) => n.pullMs > 0);
  const maxHop = Math.max(1, ...visibleLinks.map((l) => l.count));

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[120px_minmax(0,1fr)_120px] items-center text-[11px] text-muted-foreground">
        <span>Entry app</span>
        <span className="text-center">App switches ({flow.totalHops})</span>
        <span className="text-right">{hasPulls ? 'Long sitting time' : 'Active time'}</span>
      </div>

      <div className="grid grid-cols-[120px_minmax(0,1fr)_120px] items-center gap-2">
        {/* Left: Entry share bars */}
        <div className="flex flex-col gap-4">
          {nodes.map((node) => (
            <div key={node.platform} className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-1 text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <PlatformIcon platform={node.platform} size={13} />
                  <span>{copy.platforms[node.platform]}</span>
                </span>
                <span className="font-mono text-[11px] text-muted-foreground">{formatPercent(node.entryShare)}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-surface">
                <div className="h-full" style={{ width: `${Math.round(node.entryShare * 100)}%`, background: platformColor(node.platform) }} />
              </div>
            </div>
          ))}
        </div>

        {/* Center: Curved hop ribbons */}
        <svg viewBox={`0 0 220 ${flowH}`} className="block w-full" style={{ height: flowH }} role="img" aria-label={`${flow.totalHops} cross-platform switches`}>
          {nodes.map(({ platform: p }) => (
            <g key={p}>
              <circle cx={10} cy={rowY.get(p)!} r={4} fill={platformColor(p)} />
              <circle cx={210} cy={rowY.get(p)!} r={4} fill={platformColor(p)} />
            </g>
          ))}
          {visibleLinks.map((link) => {
            const y1 = rowY.get(link.from)!;
            const y2 = rowY.get(link.to)!;
            const strokeW = 1.5 + (link.count / maxHop) * 5.5;
            const path = `M 14 ${y1} C 95 ${y1}, 125 ${y2}, 206 ${y2}`;
            return (
              <g key={`${link.from}-${link.to}`}>
                <path d={path} fill="none" stroke={platformColor(link.from)} strokeWidth={strokeW} opacity={0.55}>
                  <title>{`${copy.platforms[link.from]} → ${copy.platforms[link.to]}: ${link.count} switches`}</title>
                </path>
              </g>
            );
          })}
          {visibleLinks.length === 0 ? (
            <text x={110} y={Math.round(flowH / 2) + 4} textAnchor="middle" className="fill-muted-foreground font-mono text-[11px]">
              no app switches
            </text>
          ) : null}
        </svg>

        {/* Right: Deep pull / active sink bars with matching platform icons */}
        <div className="flex flex-col gap-4">
          {nodes.map((node) => {
            const share = hasPulls ? node.pullShare : node.activeShare;
            const ms = hasPulls ? node.pullMs : node.activeMs;
            return (
              <div key={node.platform} className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-1 text-xs">
                  <span className="font-mono text-[11px] font-medium text-foreground">{formatPercent(share)}</span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
                    <span>{formatDuration(ms)}</span>
                    <PlatformIcon platform={node.platform} size={13} />
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-surface">
                  <div className="ml-auto h-full" style={{ width: `${Math.round(share * 100)}%`, background: platformColor(node.platform) }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {flow.links.length > 0 ? (
        <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-muted-foreground">
          {flow.links.slice(0, 4).map((l) => (
            <span key={`${l.from}-${l.to}`}>
              {copy.platforms[l.from]} → {copy.platforms[l.to]} ({l.count}×)
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Paired dot-strip comparing next-day <3s hunting share & rebounds after calm vs. late nights. */
export function NextDayTaxChart({ tax }: { tax: NextDayTax }) {
  if (!tax.windDownEnabled) {
    return (
      <p className="m-0 py-6 text-xs text-muted-foreground">
        Wind-down cutoff is turned off. Set a cutoff in Settings to compare calm vs. late nights.
      </p>
    );
  }
  if (!tax.hasEnoughSamples) {
    return (
      <p className="m-0 py-6 text-xs text-muted-foreground">
        Needs at least 2 calm nights and 2 late nights with next-day data to compare next-day skip rates
        (currently {tax.calm.length} calm, {tax.late.length} late).
      </p>
    );
  }

  const rows = [
    { label: 'After calm night', count: tax.calm.length, points: tax.calm, medSkip: tax.calmMedianSkip ?? 0, medReb: tax.calmMedianRebounds ?? 0, color: 'var(--watched)' },
    { label: 'After late night', count: tax.late.length, points: tax.late, medSkip: tax.lateMedianSkip ?? 0, medReb: tax.lateMedianRebounds ?? 0, color: 'var(--bedtime)' },
  ];

  const deltaPts = tax.skipDeltaPts ?? 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3">
        {rows.map((row) => (
          <div key={row.label} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-medium text-foreground">
                {row.label} <span className="font-mono text-[11px] font-normal text-muted-foreground">({row.count}d)</span>
              </span>
              <span className="font-mono text-xs text-foreground">{formatPercent(row.medSkip)}</span>
            </div>
            <svg viewBox="0 0 420 22" className="block h-[22px] w-full" role="img" aria-label={`${row.label}: median ${formatPercent(row.medSkip)} fast skips`}>
              <line x1={6} x2={414} y1={11} y2={11} stroke="var(--border)" strokeWidth={1.5} />
              {row.points.map((pt) => (
                <circle key={pt.date} cx={6 + Math.min(1, pt.nextSkipShare) * 408} cy={11} r={3.5} fill={row.color} opacity={0.45}>
                  <title>{`${pt.date}: ${formatPercent(pt.nextSkipShare)} skips`}</title>
                </circle>
              ))}
              <line x1={6 + Math.min(1, row.medSkip) * 408} x2={6 + Math.min(1, row.medSkip) * 408} y1={3} y2={19} stroke={row.color} strokeWidth={2.5} />
            </svg>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
        <span>0% — 100% next-day skips</span>
        <span className={deltaPts > 3 ? 'font-medium text-bedtime' : 'text-muted-foreground'}>
          {deltaPts > 3 ? `+${deltaPts} pts after late` : deltaPts < -3 ? `${deltaPts} pts` : 'Flat'}
        </span>
      </div>
    </div>
  );
}
