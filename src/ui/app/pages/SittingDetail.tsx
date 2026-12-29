// Trigger -> Inside -> Exit forensic sitting story card with collapsible raw reel rows and quiet delete.

import { useState } from 'react';

import type { EndCause } from '../../../shared/visit';
import { classify, completion } from '../../analysis/classify';
import { classifySittingState } from '../../analysis/sittingState';
import type { SittingWeight } from '../../analysis/sittingWeight';
import { copy } from '../../copy';
import { formatClock, formatDuration, formatPercent, formatTimes } from '../../format';
import { cn } from '../../lib/cn';

interface SittingDetailProps {
  sitting: SittingWeight;
  onDelete: (ids: string[]) => Promise<void>;
}

const STATE_LABEL = {
  tunnel: 'Gravity tunnel',
  hunting: 'Dopamine hunting',
  fragmented: 'Rebound stutter',
  clean: 'Clean break',
} as const;

const END_CAUSE_LABEL: Record<EndCause, string> = {
  next: 'scrolled past',
  ended: 'video finished',
  closed: 'closed tab',
  left: 'left viewer',
};

function triggerSummary(sitting: SittingWeight): string {
  const parts: string[] = [];
  if (sitting.run.returnedAfterMs !== undefined) {
    parts.push(`returned ${Math.max(1, Math.round(sitting.run.returnedAfterMs / 60_000))}m after previous sitting`);
  }
  if (sitting.switchBurst !== undefined && sitting.switchBurst >= 3) {
    parts.push(`${sitting.switchBurst} tab switches in prior 2m`);
  }
  if (sitting.run.entry) parts.push(`opened via ${sitting.run.entry}`);
  return parts.length > 0 ? parts.join(' · ') : 'Cold open';
}

function insideSummary(sitting: SittingWeight): string {
  const parts: string[] = [
    `${sitting.watchedCount} settled, ${sitting.fastSkips} skips <3s`,
  ];
  if (sitting.longestBlur >= 5) parts.push(`${sitting.longestBlur} skips in a row`);
  if (sitting.mutedShare >= 0.4) parts.push(`${formatPercent(sitting.mutedShare)} muted`);
  if (sitting.run.hops.length > 0) parts.push(`${sitting.run.hops.length} app ${sitting.run.hops.length === 1 ? 'hop' : 'hops'}`);
  if (sitting.loopCount > 0) parts.push(`${sitting.loopCount} looped`);
  return parts.join(' · ');
}

function exitSummary(sitting: SittingWeight): string {
  const parts: string[] = [];
  if (sitting.run.endCause) parts.push(END_CAUSE_LABEL[sitting.run.endCause]);
  if (sitting.returnedSameTab) parts.push('returned to origin tab');
  if (sitting.run.rebound && sitting.run.gapToNextMs !== undefined) {
    parts.push(`reopened ${Math.max(1, Math.round(sitting.run.gapToNextMs / 60_000))}m later`);
  }
  return parts.length > 0 ? parts.join(' · ') : 'Left viewer';
}

export function SittingDetail({ sitting, onDelete }: SittingDetailProps) {
  const [showRaw, setShowRaw] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const state = classifySittingState(sitting);

  return (
    <div className="flex flex-col gap-3 border-t border-dashed bg-surface/35 px-4 py-3.5">
      <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] text-muted-foreground">Trigger</span>
          <span className="text-foreground">{triggerSummary(sitting)}</span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] text-muted-foreground">Inside · {STATE_LABEL[state]}</span>
          <span className="text-foreground">{insideSummary(sitting)}</span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] text-muted-foreground">Exit</span>
          <span className="text-foreground">{exitSummary(sitting)}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-2.5 font-mono text-xs">
        <button
          type="button"
          aria-expanded={showRaw}
          onClick={() => setShowRaw((v) => !v)}
          className="cursor-pointer text-muted-foreground transition-colors hover:text-foreground motion-reduce:transition-none"
        >
          {showRaw ? 'Hide reel log' : `Inspect ${sitting.run.visits.length} reels`}
        </button>

        {confirming ? (
          <span className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void onDelete(sitting.run.visits.map((v) => v.id))}
              className="cursor-pointer border-b border-bedtime text-bedtime"
            >
              Confirm delete ({sitting.run.visits.length})
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="cursor-pointer text-muted-foreground transition-colors hover:text-foreground motion-reduce:transition-none">
              Cancel
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="cursor-pointer text-[11px] text-muted-foreground transition-colors hover:text-foreground motion-reduce:transition-none">
            Delete sitting
          </button>
        )}
      </div>

      {showRaw ? (
        <div className="flex flex-col gap-1.5 overflow-x-auto pt-1 font-mono text-xs">
          {sitting.run.visits.slice(0, 60).map((visit, idx) => {
            const ratio = completion(visit);
            const cls = classify(visit);
            return (
              <div key={visit.id} className="grid min-w-[480px] grid-cols-[36px_68px_84px_1fr_64px_60px_84px] items-center gap-x-3 text-muted-foreground">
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
            <span className="pt-1 text-muted-foreground">…and {sitting.run.visits.length - 60} more reels</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
