// Trust proof & engineering craft: verbatim built manifest.json alongside an interactive
// Monotonic VisitTimer sleep-jump trace demonstrating how DoomGauge prevents inflated time.

import { useState } from 'react';

import { REAL_MANIFEST_JSON } from '../data/specimen';
import { cn } from '../lib/cn';
import { HighlightedJson } from './codeTokens';
import { IconShieldCheck } from './icons';

export function ArchitectureSpecimen() {
  const [sleepJump, setSleepJump] = useState(true);

  return (
    <section id="architecture" className="border-y bg-surface/55 py-20">
      <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-10 px-6 sm:px-8">
        <div className="flex flex-col gap-2">
          <h2 className="m-0 text-balance text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[42px]">
            How the extension stays honest.
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,470px)_minmax(0,1fr)] lg:items-start lg:gap-10">
          {/* Left: Verbatim built manifest.json tokenized directly from REAL_MANIFEST_JSON */}
          <div
            className="flex min-w-0 flex-col gap-3 rounded-[14px] border bg-raised p-5"
            style={{ boxShadow: 'var(--shadow-card)' }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                <IconShieldCheck className="shrink-0 text-pull-watched" />
                <span>manifest.json</span>
              </div>
              <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-medium text-pull-watched">
                alarms only
              </span>
            </div>

            <HighlightedJson code={REAL_MANIFEST_JSON} highlightSubstring='"permissions"' />

            <p className="m-0 text-xs leading-relaxed text-muted-foreground">
              Not declared: <code className="font-mono text-foreground">tabs</code>, <code className="font-mono text-foreground">history</code>, <code className="font-mono text-foreground">cookies</code>, or external hosts. Tab-switch kinematics track opaque tab IDs only.
            </p>
          </div>

          {/* Right: Interactive Monotonic VisitTimer Sleep-Jump Trace + grounded notes */}
          <div className="flex flex-col gap-6">
            <div
              className="flex flex-col gap-4 rounded-[14px] border bg-raised p-5"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm font-semibold text-foreground">Sleep-safe timer</span>
                <button
                  type="button"
                  onClick={() => setSleepJump((v) => !v)}
                  aria-pressed={sleepJump}
                  className={cn(
                    'h-8 cursor-pointer rounded-[8px] border px-3 text-xs font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.98] motion-reduce:transition-none',
                    sleepJump
                      ? 'border-foreground bg-foreground text-background'
                      : 'border-border-strong bg-surface text-foreground hover:bg-[var(--hover-surface)]',
                  )}
                >
                  {sleepJump ? 'Laptop slept 42m mid-reel' : 'Steady 3m playback'}
                </button>
              </div>

              <div className="flex flex-col gap-2 rounded-[10px] bg-surface p-4">
                <div className="flex items-center justify-between font-mono text-xs text-muted-foreground">
                  <span>22:40:00</span>
                  <span>{sleepJump ? 'lid closed 42m' : 'foreground focus'}</span>
                  <span>{sleepJump ? '23:25:00' : '22:43:00'}</span>
                </div>

                {sleepJump ? (
                  <div className="flex min-h-8 w-full items-stretch gap-1 overflow-hidden rounded-[4px]">
                    <span className="flex shrink-0 items-center justify-center whitespace-nowrap bg-pull-watched px-2 font-mono text-[11px] text-white" style={{ width: '24%' }}>
                      1m 40s
                    </span>
                    <span className="flex flex-1 items-center justify-center whitespace-nowrap border border-dashed border-bedtime/60 bg-bedtime/10 px-1 font-mono text-[11px] text-bedtime">
                      <span className="hidden sm:inline">+0ms counted (new span)</span>
                      <span className="sm:hidden">+0ms (new span)</span>
                    </span>
                    <span className="flex shrink-0 items-center justify-center whitespace-nowrap bg-pull-watched px-2 font-mono text-[11px] text-white" style={{ width: '22%' }}>
                      1m 20s
                    </span>
                  </div>
                ) : (
                  <div className="flex h-7 w-full items-stretch overflow-hidden rounded-[4px]">
                    <span className="flex w-full items-center justify-center bg-pull-watched font-mono text-[11px] text-white">
                      span [0 .. 180,000ms] = 3m 00s
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono text-xs">
                  <span className="text-muted-foreground">
                    Wall elapsed: <strong className="text-foreground">{sleepJump ? '45m 00s' : '3m 00s'}</strong>
                  </span>
                  <span className="text-muted-foreground">
                    Saved activeMs: <strong className="text-pull-watched">3m 00s</strong>
                  </span>
                </div>
              </div>

              <p className="m-0 text-xs leading-relaxed text-muted-foreground">
                Naive timers subtract <code className="font-mono text-foreground">Date.now()</code> and log a 45-minute binge after a laptop wakes. DoomGauge measures spans on <code className="font-mono text-foreground">performance.now()</code> and splits cleanly across sleep gaps, storing everything locally in IndexedDB.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
