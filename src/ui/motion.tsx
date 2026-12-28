// Lightweight CSS transitions + rAF number easing. One load sequence per page, data that eases
// between values, and nothing that moves on its own afterwards. `prefers-reduced-motion` turns
// transform and counter motion off automatically.

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { cn } from './lib/cn';

/** Milliseconds between siblings in a load sequence. */
export const STAGGER_MS = 45;

export function MotionProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

interface RevealProps {
  /** Position in the sequence; sets the delay. */
  index?: number;
  className?: string;
  children: ReactNode;
}

/** Fade and lift in, in order. Use for sections, tiles and rows on first paint. */
export function Reveal({ index = 0, className, children }: RevealProps) {
  const delay = index > 0 ? Math.min(index, 10) * STAGGER_MS : 0;
  return (
    <div
      className={cn('animate-in fade-in-0 slide-in-from-bottom-1 duration-200 fill-mode-both motion-reduce:animate-none', className)}
      style={delay > 0 ? { animationDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}

interface AnimatedNumberProps {
  value: number;
  format: (value: number) => string;
  className?: string;
}

function reducedMotion(): boolean {
  try {
    return typeof globalThis.matchMedia === 'function' && globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return true;
  }
}

/** Eases between numeric values on change using rAF; snaps immediately in SSR or reduced motion. */
export function AnimatedNumber({ value, format, className }: AnimatedNumberProps) {
  const [shown, setShown] = useState(value);
  const fromRef = useRef(value);

  useEffect(() => {
    if (typeof requestAnimationFrame !== 'function' || reducedMotion()) {
      fromRef.current = value;
      setShown(value);
      return;
    }
    const start = fromRef.current;
    const delta = value - start;
    if (delta === 0) {
      return;
    }
    const duration = 420;
    const t0 = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const progress = Math.min(1, (now - t0) / duration);
      const eased = 1 - (1 - progress) ** 3;
      const next = start + delta * eased;
      fromRef.current = next;
      setShown(next);
      if (progress < 1) {
        frame = requestAnimationFrame(step);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <span className={className}>{format(shown)}</span>;
}

interface GrowProps {
  /** Scale axis; bars grow up, timeline runs grow right. */
  axis: 'x' | 'y';
  index?: number;
  className?: string;
  style?: CSSProperties;
  title?: string;
  children?: ReactNode;
}

/** A bar that fades in smoothly and eases on data updates. */
export function Grow({ axis, index = 0, className, style, title, children }: GrowProps) {
  const delay = index > 0 ? Math.min(index, 12) * 20 : 0;
  return (
    <span
      className={cn(
        'animate-in fade-in-0 duration-300 fill-mode-both transition-[width,height,left] motion-reduce:animate-none motion-reduce:transition-none',
        axis === 'x' ? 'origin-left' : 'origin-bottom',
        className,
      )}
      style={delay > 0 ? { ...style, animationDelay: `${delay}ms` } : style}
      title={title}
    >
      {children}
    </span>
  );
}
