// Color-coded platform marks, signal icons + exact deltas, and signed comparison pills
// designed for fast pre-attentive ADHD scanning (zero text decoding for common signals).

import { Fragment } from 'react';

import { formatWindDownLabel } from '../../shared/mirror';
import type { Platform } from '../../shared/visit';
import { minutesPastWindDown, type SittingWeight } from '../analysis/weight';
import { copy } from '../copy';
import { formatDuration } from '../format';
import { cn } from '../lib/cn';

const PLATFORM_COLOR: Record<Platform, string> = {
  youtube: 'var(--platform-youtube)',
  instagram: 'var(--platform-instagram)',
  facebook: 'var(--platform-facebook)',
};

const PLATFORM_CODE: Record<Platform, string> = {
  youtube: 'YT',
  instagram: 'IG',
  facebook: 'FB',
};

export function platformColor(platform: Platform): string {
  return PLATFORM_COLOR[platform];
}

/** Crisp 14×14 color-coded silhouette per platform. */
export function PlatformIcon({ platform, size = 14, className }: { platform: Platform; size?: number; className?: string }) {
  const color = PLATFORM_COLOR[platform];
  if (platform === 'youtube') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false" className={cn('shrink-0', className)}>
        <rect x="1" y="3" width="14" height="10" rx="2.5" fill={color} />
        <polygon points="6.6,5.6 11,8 6.6,10.4" fill="var(--bg)" />
      </svg>
    );
  }
  if (platform === 'instagram') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false" className={cn('shrink-0', className)}>
        <rect x="2" y="2" width="12" height="12" rx="3.2" stroke={color} strokeWidth="1.7" />
        <circle cx="8" cy="8" r="2.6" stroke={color} strokeWidth="1.6" />
        <circle cx="11.4" cy="4.6" r="0.9" fill={color} />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false" className={cn('shrink-0', className)}>
      <rect x="1.5" y="1.5" width="13" height="13" rx="2.5" fill={color} />
      <path d="M9.4 14.5V9.3h1.8l.3-2h-2.1V6.1c0-.6.2-1 1-1h1.1V3.3c-.3 0-1-.1-1.8-.1-1.7 0-2.8 1-2.8 2.9v1.2H5.2v2h1.7v5.2" fill="var(--bg)" />
    </svg>
  );
}

/** Single colored platform label, or chained icon trail on cross-platform hops (preserves `YT → IG` text). */
export function PlatformTrail({ sitting, compact = false }: { sitting: SittingWeight; compact?: boolean }) {
  const unique = sitting.run.platforms;
  if (unique.length <= 1) {
    const p = sitting.run.firstPlatform;
    return (
      <span className="inline-flex items-center gap-1.5 truncate text-xs text-foreground">
        <PlatformIcon platform={p} size={compact ? 12 : 14} />
        <span className="truncate">{copy.platforms[p]}</span>
      </span>
    );
  }
  const plain = unique.map((p) => PLATFORM_CODE[p]).join(' → ');
  return (
    <span className="inline-flex items-center gap-1 truncate text-xs text-foreground" aria-label={plain}>
      {unique.map((p, idx) => (
        <Fragment key={`${p}-${idx}`}>
          {idx > 0 ? <span className="text-muted-foreground" aria-hidden="true">→</span> : null}
          <PlatformIcon platform={p} size={compact ? 12 : 13} />
        </Fragment>
      ))}
      <span className="ml-1 font-mono text-[11px] text-muted-foreground">{plain}</span>
    </span>
  );
}

/** Pre-attentive signal badge with icon + exact delta. Routine short breaks stay quiet so anomalies pop. */
export function SignalBadge({
  sitting,
  windDownMinutes,
  pullThresholdMs,
}: {
  sitting: SittingWeight;
  windDownMinutes: number;
  pullThresholdMs: number;
}) {
  const spill = sitting.pastWindDown ? minutesPastWindDown(sitting.run.date, sitting.run.end, windDownMinutes) : 0;
  if (spill > 0) {
    return (
      <span className="inline-flex items-center justify-end gap-1.5 font-mono text-xs text-bedtime">
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" focusable="false" className="shrink-0">
          <path d="M12.8 9.8A5.2 5.2 0 0 1 6.2 3.2a5.2 5.2 0 1 0 6.6 6.6Z" />
        </svg>
        <span>+{spill}m past {formatWindDownLabel(windDownMinutes)}</span>
      </span>
    );
  }
  if (sitting.isDeepPull) {
    const overMin = Math.max(0, Math.round((sitting.run.activeMs - pullThresholdMs) / 60_000));
    return (
      <span className="inline-flex items-center justify-end gap-1.5 font-mono text-xs font-medium text-pull-watched">
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" focusable="false" className="shrink-0">
          <path d="M8 2.5v10M4.5 9 8 12.5 11.5 9" />
        </svg>
        <span>deep pull{overMin > 0 ? ` +${overMin}m` : ''}</span>
      </span>
    );
  }
  if (sitting.run.rebound) {
    const gapMin = sitting.run.gapToNextMs !== undefined ? Math.max(1, Math.round(sitting.run.gapToNextMs / 60_000)) : undefined;
    return (
      <span className="inline-flex items-center justify-end gap-1.5 font-mono text-xs text-foreground">
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" focusable="false" className="shrink-0">
          <path d="M3.5 8a4.5 4.5 0 1 1 1.3 3.2M3.5 4.5V8H7" />
        </svg>
        <span>{gapMin !== undefined ? `rebound ${gapMin}m` : 'rebound ≤15m'}</span>
      </span>
    );
  }
  return <span className="font-mono text-xs text-muted-foreground/55" aria-label="short break">—</span>;
}

/** Signed delta pill with directional arrow (e.g. `↓ -4m vs typical Thu`). */
export function DeltaBadge({ deltaMs, context }: { deltaMs: number; context: string }) {
  const abs = Math.abs(deltaMs);
  if (abs < 30_000) {
    return <span className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground">= near {context}</span>;
  }
  const higher = deltaMs > 0;
  return (
    <span className={cn('inline-flex items-center gap-1 font-mono text-xs', higher ? 'text-pull-watched' : 'text-muted-foreground')}>
      <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" focusable="false" className="shrink-0">
        {higher ? <path d="M8 13V3M4.5 6.5 8 3l3.5 3.5" /> : <path d="M8 3v10M4.5 9.5 8 13l3.5-3.5" />}
      </svg>
      <span>{higher ? '+' : '−'}{formatDuration(abs)} vs {context}</span>
    </span>
  );
}
