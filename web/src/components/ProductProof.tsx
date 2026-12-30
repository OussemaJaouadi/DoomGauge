// Real Chrome extension captures (Today, Sittings, Patterns, Settings) in a concentric
// Chrome extension frame with Motion Primitives sliding tab pill and Daylight/Dark split compare.

import { m } from 'motion/react';
import { useEffect, useState } from 'react';

import { cn } from '../lib/cn';

type ViewKey = 'today' | 'sittings' | 'trends' | 'settings';

const VIEWS: Record<
  ViewKey,
  {
    label: string;
    hash: string;
    icon: string;
    lightSrc: string;
    darkSrc: string;
    alt: string;
  }
> = {
  today: {
    label: 'Today',
    hash: '#today',
    icon: 'M8 4v4l2.5 1.5M14 8A6 6 0 1 1 2 8a6 6 0 0 1 12 0Z',
    lightSrc: '/shots/app-today.png',
    darkSrc: '/shots/app-today-dark.png',
    alt: 'DoomGauge Today view showing daily total, weekday delta, framed Weight Ribbon, breaks vs pulls card, and 7-day stacked mini-ribbons',
  },
  sittings: {
    label: 'Sittings',
    hash: '#sittings',
    icon: 'M2.5 4.5h11M2.5 8h11M2.5 11.5h7',
    lightSrc: '/shots/app-sittings.png',
    darkSrc: '/shots/app-sittings-dark.png',
    alt: 'DoomGauge Sittings view showing day-grouped reel sittings, app icons, filters, Spark-Strip barcodes, and tinted signal badges',
  },
  trends: {
    label: 'Patterns',
    hash: '#trends',
    icon: 'M2.5 12l3-4 3 2.5 5-6.5',
    lightSrc: '/shots/app-trends.png',
    darkSrc: '/shots/app-trends-dark.png',
    alt: 'DoomGauge Patterns view showing KPI strip, sitting survival curve, 7x24 vulnerability matrix, gateway-to-sink platform flow, and next-day late-night tax',
  },
  settings: {
    label: 'Settings',
    hash: '#settings',
    icon: 'M3 5h10M3 11h10M6 3.5v3M10 9.5v3',
    lightSrc: '/shots/app-settings.png',
    darkSrc: '/shots/app-settings-dark.png',
    alt: 'DoomGauge Settings view showing framed Calibration and In-page awareness groups, WindDownDial with 14-day median marker, and Reel Mirror cards',
  },
};

export function ProductProof({ theme }: { theme: 'light' | 'dark' }) {
  const [view, setView] = useState<ViewKey>('today');
  const [compare, setCompare] = useState(false);
  const [splitPct, setSplitPct] = useState(54);
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const current = VIEWS[view];
  const src = theme === 'dark' ? current.darkSrc : current.lightSrc;

  return (
    <section id="surfaces" className="border-y bg-surface/60 py-16 sm:py-20">
      <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-7 px-6 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="m-0 text-balance text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[40px]">
            Inside the extension.
          </h2>

          <div className="inline-flex items-center rounded-[10px] border bg-raised p-1 text-xs" role="group" aria-label="Extension screenshot view">
            {(['today', 'sittings', 'trends', 'settings'] as const).map((key) => {
              const active = view === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setView(key)}
                  aria-pressed={active}
                  className={cn(
                    'relative inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[7px] px-3 transition-colors duration-150 motion-reduce:transition-none',
                    active ? 'font-medium text-background' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {active ? (
                    <m.span
                      layoutId="proof-tab-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute inset-0 rounded-[7px] bg-foreground"
                      aria-hidden="true"
                    />
                  ) : null}
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="relative z-10 h-3.5 w-3.5 shrink-0">
                    <path d={VIEWS[key].icon} />
                  </svg>
                  <span className="relative z-10">{VIEWS[key].label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Concentric Chrome extension window frame + optional Daylight/Dark split curtain */}
        <div
          className="rounded-[18px] border bg-surface/85 p-1.5"
          style={{ boxShadow: 'var(--shadow-shot)' }}
        >
          <div className="overflow-hidden rounded-[13px] border bg-raised">
            <div className="flex items-center justify-between gap-3 border-b bg-surface/75 px-4 py-2 text-xs">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
                <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
                <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
              </div>
              <span className="truncate rounded-full border bg-raised px-3 py-0.5 font-mono text-[11px] text-muted-foreground">
                chrome-extension://doomgauge/app.html{current.hash}
              </span>
              <button
                type="button"
                onClick={() => setCompare((v) => !v)}
                aria-pressed={compare}
                className={cn(
                  'h-7 shrink-0 cursor-pointer rounded-[6px] border px-2.5 text-xs transition-colors motion-reduce:transition-none',
                  compare
                    ? 'border-foreground bg-foreground font-medium text-background'
                    : 'border-border bg-raised text-muted-foreground hover:text-foreground',
                )}
              >
                {compare ? 'Hide compare' : 'Compare themes'}
              </button>
            </div>

            <div className="relative aspect-[1280/820] w-full overflow-hidden bg-raised">
              {mounted ? (
                compare ? (
                  <>
                    <img
                      src={current.darkSrc}
                      alt={`${current.alt} (dark mode)`}
                      width={1280}
                      height={820}
                      loading="lazy"
                      decoding="async"
                      className="block h-full w-full select-none object-cover"
                    />
                    <img
                      src={current.lightSrc}
                      alt={`${current.alt} (daylight mode)`}
                      width={1280}
                      height={820}
                      loading="lazy"
                      decoding="async"
                      style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                      className="pointer-events-none absolute inset-0 block h-full w-full select-none object-cover"
                    />
                    <input
                      type="range"
                      min={10}
                      max={90}
                      value={splitPct}
                      onChange={(e) => setSplitPct(Number(e.target.value))}
                      aria-label="Drag to compare Daylight and Dark extension themes"
                      className="peer absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0"
                    />
                    <div
                      className="pointer-events-none absolute inset-y-0 z-10 w-[2px] -translate-x-1/2 bg-foreground shadow-[0_0_0_1px_rgba(255,255,255,0.45)] peer-focus-visible:[&>span]:ring-2 peer-focus-visible:[&>span]:ring-foreground peer-focus-visible:[&>span]:ring-offset-2"
                      style={{ left: `${splitPct}%` }}
                      aria-hidden="true"
                    >
                      <span className="absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-foreground font-mono text-[11px] text-background shadow-md">
                        ↔
                      </span>
                    </div>
                    <span className="pointer-events-none absolute bottom-3 left-3 z-10 rounded-full border border-border bg-raised/90 px-2.5 py-0.5 text-[11px] font-medium text-foreground backdrop-blur-sm">
                      Light
                    </span>
                    <span className="pointer-events-none absolute bottom-3 right-3 z-10 rounded-full border border-white/15 bg-black/75 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
                      Dark
                    </span>
                  </>
                ) : (
                  <img
                    src={src}
                    alt={current.alt}
                    width={1280}
                    height={820}
                    loading="lazy"
                    decoding="async"
                    className="block h-full w-full object-cover"
                  />
                )
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
