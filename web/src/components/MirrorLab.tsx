// Interactive simulator of DoomGauge's opt-in closed Shadow DOM Reel Mirror,
// staged inside a realistic matte short-form video frame instead of an empty wireframe rectangle.

import { Tabs } from '@base-ui/react/tabs';
import { AnimatePresence, m } from 'motion/react';
import { useEffect, useState } from 'react';

import { cn } from '../lib/cn';
import { IconClose, PlatformMark } from './icons';

type MirrorTab = 'doorway' | 'airlock' | 'edge' | 'counter';

export function MirrorLab() {
  const [tab, setTab] = useState<MirrorTab>('doorway');
  const [pulseText, setPulseText] = useState<string | null>('14m | 00:48 | 5 fast skips | muted');
  const [pulseAutoHide, setPulseAutoHide] = useState(false);
  const [airlockOpen, setAirlockOpen] = useState(true);
  const [countdown, setCountdown] = useState(3);
  const [exitNote, setExitNote] = useState<string | null>(null);
  const [edgeSoft, setEdgeSoft] = useState(false);
  const [edgePct, setEdgePct] = useState(64);
  const [pillHidden, setPillHidden] = useState(false);

  const firePulse = (text: string) => {
    setPulseText(text);
    setPulseAutoHide(true);
  };

  useEffect(() => {
    if (!pulseText || !pulseAutoHide) return;
    const t = setTimeout(() => {
      setPulseText(null);
      setPulseAutoHide(false);
    }, 2800);
    return () => clearTimeout(t);
  }, [pulseText, pulseAutoHide]);

  const triggerAirlock = () => {
    setExitNote(null);
    setAirlockOpen(true);
    setCountdown(3);
  };

  useEffect(() => {
    if (tab !== 'airlock' || !airlockOpen || countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [tab, airlockOpen, countdown]);

  const frameCaption =
    tab === 'doorway'
      ? 'Hidden during steady playback. Surfaces for 2.8 s only at behavioral seams.'
      : tab === 'airlock'
        ? 'Press Esc or the close icon to dismiss immediately.'
        : tab === 'edge'
          ? '3 px right edge. Solid during audio, dashed when muted or fast-skipping.'
          : 'Cross-platform sitting total in one corner. Click once to hide.';

  return (
    <section id="mirror" className="grid grid-cols-1 gap-10 py-20 lg:grid-cols-[400px_minmax(0,1fr)] lg:items-center lg:gap-16">
      {/* Left: Realistic Matte Reel Stage (swaps left/right rhythm from hero) */}
      <figure className="m-0 flex flex-col gap-3">
        <div
          tabIndex={tab === 'airlock' && airlockOpen ? 0 : -1}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && tab === 'airlock' && airlockOpen) {
              setAirlockOpen(false);
              setExitNote('Dismissed with Esc. Re-arms in 20m.');
            }
          }}
          style={{
            background: 'linear-gradient(165deg, var(--reel-top) 0%, var(--reel-mid) 54%, var(--reel-bot) 100%)',
            boxShadow: 'var(--shadow-shot)',
            color: 'var(--reel-ink)',
          }}
          className="relative flex h-[410px] w-full flex-col justify-between overflow-hidden rounded-[16px] border border-border-strong p-5"
        >
          {/* Top reel bar */}
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="inline-flex min-w-0 items-center gap-2">
              <PlatformMark platform="youtube" size={14} className="shrink-0" />
              <span className="truncate opacity-85">Shorts feed</span>
            </span>
            <span className="shrink-0 whitespace-nowrap rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] opacity-75">
              Shadow DOM
            </span>
          </div>

          {/* Subtle ambient reel scene cue (play progress + right-hand silent action column) */}
          <div className="flex items-end justify-between gap-4 pb-10 pt-16" aria-hidden="true">
            <div className="flex max-w-[230px] flex-col gap-2">
              <span className="text-xs opacity-60">@studio_clip</span>
              <span className="h-2.5 w-44 rounded-full bg-white/15" />
              <span className="h-2.5 w-32 rounded-full bg-white/10" />
              <div className="mt-2 h-[2px] w-48 overflow-hidden rounded-full bg-white/15">
                <div className="h-full w-3/5 bg-white/75" />
              </div>
            </div>
            <div className="flex flex-col items-center gap-3 pb-1 opacity-35">
              <span className="h-6 w-6 rounded-full bg-white/25" />
              <span className="h-6 w-6 rounded-full bg-white/25" />
              <span className="h-6 w-6 rounded-full bg-white/25" />
            </div>
          </div>

          {/* Edge breath overlay */}
          {tab === 'edge' ? (
            <span
              className="pointer-events-none absolute bottom-0 right-0 w-[4px] transition-opacity duration-300 motion-reduce:transition-none"
              style={{
                height: `${edgePct}%`,
                background: edgeSoft
                  ? 'repeating-linear-gradient(to top, var(--reel-muted) 0 4px, transparent 4px 8px)'
                  : edgePct >= 75
                    ? 'var(--pull-watched)'
                    : 'var(--reel-ink)',
              }}
              aria-hidden="true"
            />
          ) : null}

          {/* Doorway pulse overlay */}
          <AnimatePresence initial={false}>
            {tab === 'doorway' && pulseText ? (
              <m.div
                key={pulseText}
                role="status"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } }}
                exit={{ opacity: 0, y: 3, transition: { duration: 0.12, ease: 'easeIn' } }}
                className="absolute bottom-4 right-4 max-w-[calc(100%-2rem)] rounded-[8px] border border-white/20 bg-black/80 px-3 py-2 font-mono text-xs text-white"
              >
                {pulseText}
              </m.div>
            ) : null}
          </AnimatePresence>

          {/* Counter pill overlay */}
          {tab === 'counter' && !pillHidden ? (
            <button
              type="button"
              onClick={() => setPillHidden(true)}
              title="Click to hide for this sitting"
              className="absolute bottom-4 right-4 inline-flex cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-[8px] border border-white/20 bg-black/80 px-3 py-2 font-mono text-xs text-white transition-transform active:scale-[0.98] motion-reduce:transition-none"
            >
              <span className="font-medium text-pull-watched">16m</span>
              <span className="opacity-75">12 reels, 5 &lt;3s, +1 hop</span>
            </button>
          ) : null}

          {/* Real 3s Airlock overlay */}
          <AnimatePresence initial={false}>
            {tab === 'airlock' && airlockOpen ? (
              <m.div
                role="status"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] } }}
                exit={{ opacity: 0, y: 4, transition: { duration: 0.11, ease: 'easeIn' } }}
                className="absolute bottom-4 right-4 w-[min(308px,calc(100%-2rem))] rounded-[12px] border border-white/20 bg-black/88 p-4 text-white"
              >
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="font-mono text-2xl font-semibold">15m</span>
                  <span className="font-mono text-xs opacity-70">00:48 now</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAirlockOpen(false);
                      setExitNote('Dismissed immediately. Re-arms in 20m.');
                    }}
                    aria-label="Dismiss airlock"
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[6px] opacity-75 transition-[opacity,transform] hover:opacity-100 active:scale-[0.95] motion-reduce:transition-none"
                  >
                    <IconClose />
                  </button>
                </div>
                <p className="m-0 mb-3.5 text-xs leading-relaxed opacity-75">
                  18 reels, 9 skips under 3s, 2 apps.
                </p>
                <div className="flex items-center gap-4 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setAirlockOpen(false);
                      setExitNote('Focused previous non-reel tab (skipped home feed).');
                    }}
                    className="h-8 cursor-pointer rounded-[6px] bg-white px-3 font-medium text-black transition-transform active:scale-[0.98] motion-reduce:transition-none"
                  >
                    Step out
                  </button>
                  <button
                    type="button"
                    disabled={countdown > 0}
                    onClick={() => {
                      setAirlockOpen(false);
                      setExitNote('Continuing. Next gentle check-in at 35m.');
                    }}
                    className="h-8 min-w-[124px] cursor-pointer text-left tabular-nums opacity-80 enabled:hover:opacity-100 disabled:cursor-default disabled:opacity-45"
                  >
                    {countdown > 0 ? `Keep watching (${countdown}s)` : 'Keep watching'}
                  </button>
                </div>
              </m.div>
            ) : null}
          </AnimatePresence>
        </div>

        <figcaption className="text-xs text-muted-foreground">{frameCaption}</figcaption>
      </figure>

      {/* Right: Controls & Explanation */}
      <div className="flex flex-col gap-5">
        <h2 className="m-0 text-balance text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[42px]">
          Awareness at the seam, never a curfew.
        </h2>
        <p className="m-0 max-w-[54ch] text-pretty text-base leading-relaxed text-muted-foreground">
          Permanent timers turn into wallpaper and hard blockers invite workarounds. The opt-in Reel Mirror lives in a closed Shadow DOM and defaults to off.
        </p>

        <Tabs.Root value={tab} onValueChange={(v) => setTab(v as MirrorTab)}>
          <Tabs.List className="inline-flex flex-wrap items-center gap-1.5 rounded-[10px] border bg-surface/75 p-1 text-xs" aria-label="Reel Mirror modes">
            {(
              [
                ['doorway', 'Doorway pulse'],
                ['airlock', '3s Airlock'],
                ['edge', 'Edge breath'],
                ['counter', 'Counter'],
              ] as const
            ).map(([value, label]) => {
              const active = tab === value;
              return (
                <Tabs.Tab
                  key={value}
                  value={value}
                  className={cn(
                    'relative h-8 cursor-pointer rounded-[7px] px-3 transition-colors motion-reduce:transition-none',
                    active ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {active ? (
                    <m.span
                      layoutId="mirror-tab-pill"
                      className="absolute inset-0 rounded-[7px] bg-raised shadow-xs"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    />
                  ) : null}
                  <span className="relative z-10">{label}</span>
                </Tabs.Tab>
              );
            })}
          </Tabs.List>

          <div className="pt-5">
            <Tabs.Panel value="doorway" className="flex flex-col gap-4">
              <p className="m-0 max-w-[52ch] text-pretty text-sm leading-relaxed text-muted-foreground">
                Invisible during steady watching. Pulses quietly on a 5+ fast-skip streak, a cross-app hop, or a short rebound after closing. Zero buttons, zero scolding.
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <button type="button" onClick={() => firePulse('14m | 00:48 | 5 fast skips | muted')} className="h-9 cursor-pointer whitespace-nowrap rounded-[8px] border border-border-strong bg-raised px-3.5 text-xs font-medium text-foreground transition-[background-color,transform] duration-150 hover:bg-[var(--hover-surface)] active:scale-[0.98] motion-reduce:transition-none">
                  Simulate 5 fast skips
                </button>
                <button type="button" onClick={() => firePulse('18m | 00:52 | 2 apps this sitting')} className="h-9 cursor-pointer whitespace-nowrap rounded-[8px] border border-border-strong bg-raised px-3.5 text-xs font-medium text-foreground transition-[background-color,transform] duration-150 hover:bg-[var(--hover-surface)] active:scale-[0.98] motion-reduce:transition-none">
                  Simulate YT to IG hop
                </button>
                <button type="button" onClick={() => firePulse('1m | 01:02 | back 4m after closing')} className="h-9 cursor-pointer whitespace-nowrap rounded-[8px] border border-border-strong bg-raised px-3.5 text-xs font-medium text-foreground transition-[background-color,transform] duration-150 hover:bg-[var(--hover-surface)] active:scale-[0.98] motion-reduce:transition-none">
                  Simulate 4m rebound
                </button>
              </div>
            </Tabs.Panel>

            <Tabs.Panel value="airlock" className="flex flex-col gap-4">
              <p className="m-0 max-w-[52ch] text-pretty text-sm leading-relaxed text-muted-foreground">
                A 3-second landing beat anchored with the wall clock. Press Esc to dismiss right away, or Step out to return to your previous non-reel tab instead of the platform feed.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <button type="button" onClick={triggerAirlock} className="h-9 cursor-pointer whitespace-nowrap rounded-[8px] border border-border-strong bg-raised px-3.5 text-xs font-medium text-foreground transition-[background-color,transform] duration-150 hover:bg-[var(--hover-surface)] active:scale-[0.98] motion-reduce:transition-none">
                  Replay 3s airlock
                </button>
                {exitNote ? <span className="text-xs text-muted-foreground">{exitNote}</span> : null}
              </div>
            </Tabs.Panel>

            <Tabs.Panel value="edge" className="flex flex-col gap-4">
              <p className="m-0 max-w-[52ch] text-pretty text-sm leading-relaxed text-muted-foreground">
                Zero numbers and zero text: a 4 px right-edge indicator growing with sitting length, switching to dashed when muted or fast-skipping.
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <button type="button" onClick={() => setEdgeSoft((v) => !v)} className="h-9 cursor-pointer whitespace-nowrap rounded-[8px] border border-border-strong bg-raised px-3.5 text-xs font-medium text-foreground transition-[background-color,transform] duration-150 hover:bg-[var(--hover-surface)] active:scale-[0.98] motion-reduce:transition-none">
                  Texture: {edgeSoft ? 'Dashed (muted)' : 'Solid (audio)'}
                </button>
                <button type="button" onClick={() => setEdgePct((p) => (p >= 90 ? 36 : p + 26))} className="h-9 cursor-pointer whitespace-nowrap rounded-[8px] border border-border-strong bg-raised px-3.5 text-xs font-medium tabular-nums text-foreground transition-[background-color,transform] duration-150 hover:bg-[var(--hover-surface)] active:scale-[0.98] motion-reduce:transition-none">
                  Grow sitting ({edgePct}%)
                </button>
              </div>
            </Tabs.Panel>

            <Tabs.Panel value="counter" className="flex flex-col gap-4">
              <p className="m-0 max-w-[52ch] text-pretty text-sm leading-relaxed text-muted-foreground">
                Monochrome corner readout showing unified cross-platform sitting duration, reels touched, and skips under 3 seconds. Click once to hide.
              </p>
              <div className="flex items-center gap-3">
                <button type="button" onClick={() => setPillHidden((v) => !v)} className="h-9 cursor-pointer whitespace-nowrap rounded-[8px] border border-border-strong bg-raised px-3.5 text-xs font-medium text-foreground transition-[background-color,transform] duration-150 hover:bg-[var(--hover-surface)] active:scale-[0.98] motion-reduce:transition-none">
                  {pillHidden ? 'Show counter' : 'Hide counter'}
                </button>
              </div>
            </Tabs.Panel>
          </div>
        </Tabs.Root>
      </div>
    </section>
  );
}
