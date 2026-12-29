// Real Chrome extension captures (Sittings, Today, Trends) automatically matched to Daylight and Dark modes.

import { useState } from 'react';

import { cn } from '../lib/cn';

type ViewKey = 'sittings' | 'today' | 'trends';

const VIEWS: Record<
  ViewKey,
  {
    label: string;
    lightSrc: string;
    darkSrc: string;
    alt: string;
  }
> = {
  sittings: {
    label: 'Sittings',
    lightSrc: '/shots/app-sittings.png',
    darkSrc: '/shots/app-sittings-dark.png',
    alt: 'DoomGauge Sittings view showing day-grouped reel sittings, app icons, filters, Spark-Strip barcodes, and signal badges',
  },
  today: {
    label: 'Today',
    lightSrc: '/shots/app-today.png',
    darkSrc: '/shots/app-today-dark.png',
    alt: 'DoomGauge Today view showing daily total, weekday delta, Weight Ribbon, breaks vs pulls bar, and 7-day stacked mini-ribbons',
  },
  trends: {
    label: 'Trends',
    lightSrc: '/shots/app-trends.png',
    darkSrc: '/shots/app-trends-dark.png',
    alt: 'DoomGauge Trends view showing 90-day weekday bars, weekly platform balance stacks, and first and last reel drift lines',
  },
};

export function ProductProof({ theme }: { theme: 'light' | 'dark' }) {
  const [view, setView] = useState<ViewKey>('today');
  const current = VIEWS[view];
  const src = theme === 'dark' ? current.darkSrc : current.lightSrc;

  return (
    <section id="surfaces" className="border-y bg-surface/65 py-16 sm:py-20">
      <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-8 px-6 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <h2 className="m-0 text-balance text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[40px]">
            Inside the Chrome extension.
          </h2>

          <div className="inline-flex items-center rounded-[10px] border bg-raised p-1 text-xs" role="group" aria-label="Extension screenshot view">
            {(['today', 'sittings', 'trends'] as const).map((key) => {
              const active = view === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setView(key)}
                  aria-pressed={active}
                  className={cn(
                    'h-8 cursor-pointer rounded-[7px] px-3.5 transition-colors duration-150 motion-reduce:transition-none',
                    active ? 'bg-foreground font-medium text-background' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {VIEWS[key].label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          className="overflow-hidden rounded-[14px] bg-raised"
          style={{ boxShadow: '0 0 0 1px var(--shot-ring), var(--shadow-shot)' }}
        >
          <img
            key={src}
            src={src}
            alt={current.alt}
            width={1280}
            height={820}
            loading="eager"
            className="block h-auto w-full"
          />
        </div>
      </div>
    </section>
  );
}
