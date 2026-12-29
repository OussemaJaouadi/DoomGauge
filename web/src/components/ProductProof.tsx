// Full-width interactive Chrome capture showcase. Automatically matches Light and Dark captures
// to the page theme so screenshots belong natively on the surface.

import { m } from 'motion/react';
import { useState } from 'react';

import { cn } from '../lib/cn';

type ViewKey = 'sittings' | 'today';

const VIEWS: Record<
  ViewKey,
  {
    label: string;
    caption: string;
    lightSrc: string;
    darkSrc: string;
    alt: string;
  }
> = {
  sittings: {
    label: 'Sittings log',
    caption: 'Color-coded platform marks, live signal filters, day groupings, and icon+delta badges.',
    lightSrc: '/shots/app-sittings.png',
    darkSrc: '/shots/app-sittings-dark.png',
    alt: 'DoomGauge Sittings view with color-coded YouTube, Instagram, and Facebook icons, filter chips with counts, day headers, Spark-Strip barcodes, and signal deltas',
  },
  today: {
    label: 'Today canvas',
    caption: 'Proportional Weight Ribbon with bottom platform rails, weekday delta, breaks vs. pulls bar, and 7-day median.',
    lightSrc: '/shots/app-today.png',
    darkSrc: '/shots/app-today-dark.png',
    alt: 'DoomGauge Today view showing 30m 15s total, weekday delta, Weight Ribbon with platform color rails, breaks vs pulls split bar, and 7-day stacked mini-ribbons',
  },
};

export function ProductProof({ theme }: { theme: 'light' | 'dark' }) {
  const [view, setView] = useState<ViewKey>('sittings');
  const current = VIEWS[view];
  const src = theme === 'dark' ? current.darkSrc : current.lightSrc;

  return (
    <section id="surfaces" className="border-y bg-surface/65 py-16 sm:py-20">
      <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-8 px-6 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex flex-col gap-2.5">
            <h2 className="m-0 text-balance text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[40px]">
              Built to read in half a second.
            </h2>
            <p className="m-0 max-w-[56ch] text-pretty text-base leading-relaxed text-muted-foreground">
              Color-coded platform marks, signal deltas, and instant filters let you spot pulls and rebounds without decoding walls of gray text.
            </p>
          </div>

          <div className="inline-flex items-center rounded-[10px] border bg-raised p-1 text-xs" role="group" aria-label="Extension screenshot view">
            {(['sittings', 'today'] as const).map((key) => {
              const active = view === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setView(key)}
                  aria-pressed={active}
                  className={cn(
                    'relative h-8 cursor-pointer rounded-[7px] px-3.5 transition-colors duration-150 motion-reduce:transition-none',
                    active ? 'font-medium text-background' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {active ? (
                    <m.span
                      layoutId="proof-view-pill"
                      className="absolute inset-0 rounded-[7px] bg-foreground"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    />
                  ) : null}
                  <span className="relative z-10">{VIEWS[key].label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <figure className="m-0 flex flex-col gap-3">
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
          <figcaption className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{current.label}</span>
            <span>{current.caption}</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
