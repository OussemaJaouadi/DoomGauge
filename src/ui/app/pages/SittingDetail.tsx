// Expanded reel-by-reel sequence, Shape-2 kinematic whisper line, and quiet sitting delete.

import { useState } from 'react';

import { classify, completion } from '../../analysis/classify';
import type { SittingWeight } from '../../analysis/weight';
import { copy } from '../../copy';
import { formatClock, formatDuration, formatPercent, formatTimes } from '../../format';
import { cn } from '../../lib/cn';

interface SittingDetailProps {
  sitting: SittingWeight;
  onDelete: (ids: string[]) => Promise<void>;
}

function kinematicLine(sitting: SittingWeight): string {
  const parts: string[] = [];
  if (sitting.run.entry) parts.push(`entry: ${sitting.run.entry}`);
  if (sitting.run.passes > 0) parts.push(`${sitting.run.passes} passed`);
  if (sitting.backCount > 0) parts.push(`${sitting.backCount}× back`);
  if (sitting.mutedShare > 0) parts.push(`${formatPercent(sitting.mutedShare)} muted`);
  if (sitting.fastRateShare > 0) parts.push(`${formatPercent(sitting.fastRateShare)} >1×`);
  if (sitting.attentionRatio < 0.95) parts.push(`${formatPercent(sitting.attentionRatio)} focus`);
  if (sitting.longestBlur >= 4) parts.push(`blur ×${sitting.longestBlur}`);
  if (sitting.switchBurst !== undefined && sitting.switchBurst > 0) parts.push(`${sitting.switchBurst} tab switches before`);
  if (sitting.returnedSameTab) parts.push('returned to same tab');
  if (sitting.run.endCause) parts.push(`ended: ${sitting.run.endCause}`);
  return parts.join(' · ');
}

export function SittingDetail({ sitting, onDelete }: SittingDetailProps) {
  const [confirming, setConfirming] = useState(false);
  const kin = kinematicLine(sitting);

  return (
    <div className="flex flex-col gap-3 border-t border-dashed py-3 pl-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <span className="font-mono text-xs text-muted-foreground">{kin || 'No extra kinematics recorded.'}</span>
        {confirming ? (
          <span className="flex items-center gap-3 font-mono text-xs">
            <button
              type="button"
              onClick={() => void onDelete(sitting.run.visits.map((v) => v.id))}
              className="cursor-pointer border-b border-bedtime text-bedtime"
            >
              Confirm delete ({sitting.run.visits.length})
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="cursor-pointer text-muted-foreground hover:text-foreground">
              Cancel
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="cursor-pointer font-mono text-[11px] text-muted-foreground hover:text-foreground">
            Delete sitting
          </button>
        )}
      </div>

      <div className="flex flex-col gap-1.5 font-mono text-xs">
        {sitting.run.visits.slice(0, 60).map((visit, idx) => {
          const ratio = completion(visit);
          const cls = classify(visit);
          return (
            <div key={visit.id} className="grid grid-cols-[36px_68px_84px_1fr_64px_60px_84px] items-center gap-x-3 text-muted-foreground">
              <span>#{idx + 1}</span>
              <span>{formatClock(visit.startedAt)}</span>
              <span className="font-sans">{copy.platforms[visit.platform]}</span>
              <span className="truncate">{visit.reelId ?? '—'}</span>
              <span className={cn('text-right', cls !== 'skip' && 'text-foreground')}>{formatDuration(visit.activeMs)}</span>
              <span className="text-right">{ratio === undefined ? '—' : formatTimes(ratio)}</span>
              <span className="text-right">{copy.classes[cls]}</span>
            </div>
          );
        })}
        {sitting.run.visits.length > 60 ? (
          <span className="pt-1 text-muted-foreground">…and {sitting.run.visits.length - 60} more reels in this sitting</span>
        ) : null}
      </div>
    </div>
  );
}
