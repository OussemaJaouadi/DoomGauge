// Tactile instrument micro-primitives: SlidingValue, TextMorph, CopyButton, SliderDetents.

import { AnimatePresence, m } from 'motion/react';
import { useEffect, useId, useState } from 'react';

import { cn } from '../lib/cn';
import { IconAlert, IconCheck, IconCopy } from './icons';

export function SlidingValue({ value, className }: { value: string; className?: string }) {
  return (
    <span className={cn('inline-flex overflow-hidden font-sans leading-none tabular-nums', className)} aria-live="polite">
      <AnimatePresence mode="popLayout" initial={false}>
        <m.span
          key={value}
          initial={{ y: '38%', opacity: 0 }}
          animate={{ y: '0%', opacity: 1 }}
          exit={{ y: '-38%', opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="inline-block"
        >
          {value}
        </m.span>
      </AnimatePresence>
    </span>
  );
}

export function TextMorph({ text, className }: { text: string; className?: string }) {
  return (
    <span className={cn('relative inline-block', className)}>
      <AnimatePresence mode="wait" initial={false}>
        <m.span
          key={text}
          initial={{ opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] } }}
          exit={{ opacity: 0, y: -2, transition: { duration: 0.1, ease: 'easeIn' } }}
          className="inline-block"
        >
          {text}
        </m.span>
      </AnimatePresence>
    </span>
  );
}

export function CopyButton({
  value,
  label = 'Copy',
  copiedLabel = 'Copied',
  className,
}: {
  value: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
}) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setStatus('copied');
    } catch {
      setStatus('failed');
    }
  };

  useEffect(() => {
    if (status === 'idle') return;
    const t = setTimeout(() => setStatus('idle'), 2200);
    return () => clearTimeout(t);
  }, [status]);

  const text = status === 'copied' ? copiedLabel : status === 'failed' ? 'Select text' : label;

  return (
    <>
      <button
        type="button"
        onClick={() => void handleCopy()}
        className={cn(
          'relative inline-flex h-9 min-w-[96px] shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] border border-border-strong bg-raised pl-2.5 pr-3 text-xs font-medium text-foreground transition-[background-color,border-color,color,transform] duration-150 hover:bg-[var(--hover-surface)] active:scale-[0.98] motion-reduce:transition-none',
          status === 'failed' && 'border-bedtime text-bedtime',
          className,
        )}
      >
        <span className="relative inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center">
          <AnimatePresence mode="wait" initial={false}>
            {status === 'copied' ? (
              <m.span key="check" initial={{ opacity: 0, scale: 0.75 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.75 }} transition={{ duration: 0.12 }} className="inline-flex text-pull-watched">
                <IconCheck />
              </m.span>
            ) : status === 'failed' ? (
              <m.span key="alert" initial={{ opacity: 0, scale: 0.75 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.75 }} transition={{ duration: 0.12 }} className="inline-flex">
                <IconAlert />
              </m.span>
            ) : (
              <m.span key="copy" initial={{ opacity: 0, scale: 0.75 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.75 }} transition={{ duration: 0.12 }} className="inline-flex text-muted-foreground">
                <IconCopy />
              </m.span>
            )}
          </AnimatePresence>
        </span>
        <TextMorph text={text} />
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {status === 'copied'
          ? 'Copied to clipboard.'
          : status === 'failed'
            ? 'Clipboard unavailable. Select and copy manually.'
            : ''}
      </span>
    </>
  );
}

export interface DetentOption<T extends number> {
  value: T;
  label: string;
  shortLabel?: string;
}

/** Tactile detent rail with generous horizontal padding so edge ticks ("Off" / "04:00") never clip. */
export function SliderDetents<T extends number>({
  label,
  options,
  value,
  onChange,
  hint,
}: {
  label: string;
  options: readonly DetentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  hint?: string;
}) {
  const id = useId();
  const activeIdx = Math.max(0, options.findIndex((o) => o.value === value));
  const current = options[activeIdx]!;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{label}</span>
          {hint ? <span className="ml-2 text-muted-foreground">{hint}</span> : null}
        </label>
        <span className="rounded-[6px] bg-surface px-2 py-0.5 font-mono text-xs font-medium text-foreground">{current.label}</span>
      </div>

      <div className="relative px-2 pt-1">
        <input
          id={id}
          type="range"
          min={0}
          max={options.length - 1}
          step={1}
          value={activeIdx}
          onChange={(e) => {
            const next = options[Number(e.target.value)];
            if (next) onChange(next.value);
          }}
          aria-valuetext={current.label}
          className="peer absolute inset-x-2 top-0 z-20 h-11 w-[calc(100%-1rem)] cursor-pointer opacity-0"
        />

        <div
          className="relative flex items-center justify-between py-1 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-foreground"
          aria-hidden="true"
        >
          <span className="pointer-events-none absolute inset-x-1 top-[10px] h-[1.5px] bg-border-strong" />
          {options.map((opt, idx) => {
            const active = idx === activeIdx;
            return (
              <span
                key={opt.value}
                className="relative z-10 flex flex-col items-center gap-1.5"
              >
                <span
                  className={cn(
                    'block rounded-full transition-transform duration-150 motion-reduce:transition-none',
                    active ? 'h-3.5 w-2 bg-pull-watched' : 'h-2.5 w-0.5 bg-muted-foreground/60',
                  )}
                />
                <span
                  className={cn(
                    'font-mono text-[11px] transition-colors sm:text-xs motion-reduce:transition-none',
                    active ? 'font-medium text-foreground' : 'text-faint',
                  )}
                >
                  <span className="hidden sm:inline">{opt.label}</span>
                  <span className="sm:hidden">{opt.shortLabel ?? (opt.label === 'Off' ? 'Off' : opt.label.slice(0, 2))}</span>
                </span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
