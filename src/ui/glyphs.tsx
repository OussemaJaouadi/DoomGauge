// Colour map swatches and ink levels shared by charts.

import type { Platform } from '../shared/visit';
import { cn } from './lib/cn';

export const PLATFORM_BG: Record<Platform, string> = {
  youtube: 'bg-youtube',
  instagram: 'bg-instagram',
  facebook: 'bg-facebook',
};

export const PLATFORM_FILL: Record<Platform, string> = {
  youtube: 'var(--platform-youtube)',
  instagram: 'var(--platform-instagram)',
  facebook: 'var(--platform-facebook)',
};

export const INK_BG = ['bg-ink-1', 'bg-ink-2', 'bg-ink-3', 'bg-ink-4', 'bg-ink-5', 'bg-ink-6', 'bg-ink-7'];

export type SwatchKind = Platform | 'run' | 'night' | 'ink';

const SWATCH_BG: Record<SwatchKind, string> = {
  ...PLATFORM_BG,
  run: 'bg-run',
  night: 'bg-night',
  ink: 'bg-muted-foreground',
};

export function Swatch({ kind, className }: { kind: SwatchKind; className?: string }) {
  return <span className={cn('swatch', SWATCH_BG[kind], className)} aria-hidden="true" />;
}
