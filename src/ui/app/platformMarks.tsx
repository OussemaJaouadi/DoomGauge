// Color-coded platform marks, coexisting signal badges (attached to the exact sitting that earned each),
// and signed comparison pills for fast pre-attentive scanning.

import { Fragment } from 'react';

import { formatWindDownLabel, minutesPastWindDown } from '../../shared/mirror';
import type { Platform } from '../../shared/visit';
import { isHuntingSitting } from '../analysis/sittingState';
import type { SittingWeight } from '../analysis/sittingWeight';
import { copy } from '../copy';
import { formatDuration } from '../format';
import { cn } from '../lib/cn';

const PLATFORM_COLOR: Record<Platform, string> = {
  youtube: 'var(--platform-youtube)',
  instagram: 'var(--platform-instagram)',
  facebook: 'var(--platform-facebook)',
  tiktok: 'var(--platform-tiktok)',
};

const PLATFORM_CODE: Record<Platform, string> = {
  youtube: 'YT',
  instagram: 'IG',
  facebook: 'FB',
  tiktok: 'TT',
};

export function platformColor(platform: Platform): string {
  return PLATFORM_COLOR[platform];
}

export function platformCode(platform: Platform): string {
  return PLATFORM_CODE[platform];
}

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
  if (platform === 'tiktok') {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false" className={cn('shrink-0', className)}>
        <rect x="1.5" y="1.5" width="13" height="13" rx="2.5" fill={color} />
        <path d="M9.6 4.2v5.1a2.35 2.35 0 1 1-1.7-2.25V8.6a.9.9 0 1 0 .6.85V4.2h1.1c.2 1.1 1 1.9 2.1 2.05v1.3c-.9-.08-1.6-.45-2.1-1Z" fill="var(--bg)" />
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

export function PlatformTrail({ sitting, compact = false, iconOnly = false }: { sitting: SittingWeight; compact?: boolean; iconOnly?: boolean }) {
  const unique = sitting.run.platforms;
  if (unique.length <= 1) {
    const p = sitting.run.firstPlatform;
    const label = copy.platforms[p];
    return (
      <span className="inline-flex items-center gap-1.5 truncate text-xs text-foreground" title={label}>
        <PlatformIcon platform={p} size={compact ? 12 : iconOnly ? 16 : 14} />
        {iconOnly ? <span className="sr-only">{label}</span> : <span className="truncate">{label}</span>}
      </span>
    );
  }
  const plain = unique.map((p) => PLATFORM_CODE[p]).join(' → ');
  const fullTitle = unique.map((p) => copy.platforms[p]).join(' → ');
  return (
    <span className="inline-flex items-center gap-1 truncate text-xs text-foreground" title={fullTitle}>
      {unique.map((p, idx) => (
        <Fragment key={`${p}-${idx}`}>
          {idx > 0 ? <span className="text-[11px] text-muted-foreground" aria-hidden="true">→</span> : null}
          <PlatformIcon platform={p} size={compact ? 12 : iconOnly ? 15 : 13} />
        </Fragment>
      ))}
      {iconOnly ? <span className="sr-only">{plain}</span> : <span className="ml-1 font-mono text-[11px] text-muted-foreground">{plain}</span>}
    </span>
  );
}

/** Coexisting signal badges so deep pull + past wind-down + returning rebound all stay visible together. */
export function SignalBadges({
  sitting,
  windDownMinutes,
  pullThresholdMs,
}: {
  sitting: SittingWeight;
  windDownMinutes: number;
  pullThresholdMs: number;
}) {
  const spill = sitting.pastWindDown ? minutesPastWindDown(sitting.run.date, sitting.run.end, windDownMinutes) : 0;
  const overMin = sitting.isDeepPull ? Math.max(0, Math.round((sitting.run.activeMs - pullThresholdMs) / 60_000)) : 0;
  const hunting = isHuntingSitting(sitting);
  const returnMin = sitting.run.returnedAfterMs !== undefined ? Math.max(1, Math.round(sitting.run.returnedAfterMs / 60_000)) : undefined;

  if (!sitting.isDeepPull && !hunting && spill <= 0 && returnMin === undefined) {
    return <span className="font-mono text-xs text-muted-foreground/55" aria-label="clean break">—</span>;
  }

  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-1.5 text-[11px] tabular-nums">
      {sitting.isDeepPull ? (
        <span className="inline-flex items-center gap-1 rounded-[5px] border border-pull-watched/30 bg-pull-watched/10 px-1.5 py-0.5 font-medium text-pull-watched" title="Long sitting">
          <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" focusable="false" className="shrink-0">
            <path d="M8 2.5v10M4.5 9 8 12.5 11.5 9" />
          </svg>
          <span>long{overMin > 0 ? ` +${overMin}m` : ''}</span>
        </span>
      ) : null}
      {hunting ? (
        <span className="inline-flex items-center gap-1 rounded-[5px] border px-1.5 py-0.5 font-medium" style={{ color: 'var(--hunting)', borderColor: 'color-mix(in srgb, var(--hunting) 30%, transparent)', background: 'color-mix(in srgb, var(--hunting) 10%, transparent)' }} title="Rapid skipping under 3s">
          <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" focusable="false" className="shrink-0">
            <path d="M3 4.5 7 8l-4 3.5M9 4.5 13 8l-4 3.5" />
          </svg>
          <span>rapid skip</span>
        </span>
      ) : null}
      {returnMin !== undefined ? (
        <span className="inline-flex items-center gap-1 rounded-[5px] border bg-accent/60 px-1.5 py-0.5 text-foreground" title={`Returned ${returnMin}m after previous sitting`}>
          <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" focusable="false" className="shrink-0">
            <path d="M3.5 8a4.5 4.5 0 1 1 1.3 3.2M3.5 4.5V8H7" />
          </svg>
          <span>{returnMin}m back</span>
        </span>
      ) : null}
      {spill > 0 ? (
        <span className="inline-flex items-center gap-1 rounded-[5px] border border-bedtime/30 bg-bedtime/10 px-1.5 py-0.5 text-bedtime" title={`+${spill}m past ${formatWindDownLabel(windDownMinutes)} wind-down`}>
          <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" focusable="false" className="shrink-0">
            <path d="M12.8 9.8A5.2 5.2 0 0 1 6.2 3.2a5.2 5.2 0 1 0 6.6 6.6Z" />
          </svg>
          <span>+{spill}m past {formatWindDownLabel(windDownMinutes)}</span>
        </span>
      ) : null}
    </span>
  );
}

export function DeltaBadge({ deltaMs, context }: { deltaMs: number; context: string }) {
  const abs = Math.abs(deltaMs);
  if (abs < 30_000) {
    return <span className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground">= near {context}</span>;
  }
  const higher = deltaMs > 0;
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs tabular-nums', higher ? 'text-pull-watched' : 'text-muted-foreground')}>
      <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" focusable="false" className="shrink-0">
        {higher ? <path d="M8 13V3M4.5 6.5 8 3l3.5 3.5" /> : <path d="M8 3v10M4.5 9.5 8 13l3.5-3.5" />}
      </svg>
      <span>{higher ? '+' : '−'}{formatDuration(abs)} vs {context}</span>
    </span>
  );
}
