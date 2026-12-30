// Full-width Desktop Chrome Stage + Kokonut-style catalog-numbered mode rail:
// Uses Paper Shaders <GrainGradient> (WebGL2, 1 canvas budget) inside the 9:16 cinema reel,
// Interior dot-matrix well, and Ein UI frosted-rim Shadow DOM overlays.

import { GrainGradient } from '@paper-design/shaders-react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

import { cn } from '../lib/cn';
import { IconClose, PlatformMark } from './icons';

type MirrorTab = 'doorway' | 'airlock' | 'edge' | 'counter';
type DemoPlatform = 'youtube' | 'instagram';

function ModeIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-3.5 w-3.5 shrink-0">
      <path d={d} />
    </svg>
  );
}

const MODES: readonly { id: MirrorTab; code: string; label: string; blurb: string; icon: string }[] = [
  { id: 'doorway', code: '01', label: 'Brief pulse', blurb: 'Shows 2.8s on skip streak, switch, or return.', icon: 'M2.5 8h3l1.5-3.5 2.5 7L11 8h2.5' },
  { id: 'airlock', code: '02', label: 'Pause prompt', blurb: '3s pause on long sittings; Esc dismisses.', icon: 'M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12ZM6.4 5.8v4.4M9.6 5.8v4.4' },
  { id: 'edge', code: '03', label: 'Edge bar', blurb: '3 px right-edge bar growing with time.', icon: 'M3 3h10v10H3zM13 4v8' },
  { id: 'counter', code: '04', label: 'Counter', blurb: 'Corner pill readout; click to hide.', icon: 'M8 4v4l2.5 1.5M14 8A6 6 0 1 1 2 8a6 6 0 0 1 12 0Z' },
];

const PULSE_EVENTS = [
  { id: 'skips', label: '5 skipped (<3s)', platform: 'youtube' as DemoPlatform, muted: true, text: '14m · 00:48 · 5 skipped · muted' },
  { id: 'hop', label: 'YT → IG switch', platform: 'instagram' as DemoPlatform, muted: false, text: '18m · 00:52 · 2 apps switched' },
  { id: 'rebound', label: '4m return', platform: 'youtube' as DemoPlatform, muted: false, text: '1m · 01:02 · back 4m after closing' },
] as const;

const YT_COLORS = ['#1d3566', '#2e5eb8', '#15223b', '#8f3f4a'];
const IG_COLORS = ['#2a1847', '#6a36a8', '#1a1b33', '#b84b6a'];

export function MirrorLab() {
  const prefersReduced = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const [hydrated, setHydrated] = useState(false);
  const [inView, setInView] = useState(true);
  const [motionPaused, setMotionPaused] = useState(false);

  const [tab, setTab] = useState<MirrorTab>('doorway');
  const [platform, setPlatform] = useState<DemoPlatform>('youtube');
  const [muted, setMuted] = useState(true);
  const [activePulseId, setActivePulseId] = useState<string | null>('skips');
  const [pulseText, setPulseText] = useState<string | null>(PULSE_EVENTS[0].text);
  const [pulseAutoHide, setPulseAutoHide] = useState(false);

  const [airlockOpen, setAirlockOpen] = useState(true);
  const [countdown, setCountdown] = useState(3);
  const [exitNote, setExitNote] = useState<string | null>(null);

  const [edgeMin, setEdgeMin] = useState(14);
  const [edgeSoft, setEdgeSoft] = useState(false);
  const [pillHidden, setPillHidden] = useState(false);

  const edgePct = Math.min(100, Math.round((edgeMin / 20) * 100));
  const shaderSpeed = prefersReduced || motionPaused || !inView ? 0 : 0.24;

  useEffect(() => { setHydrated(true); }, []);

  useEffect(() => {
    const node = stageRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => setInView(entries[0]?.isIntersecting ?? true),
      { threshold: 0.05 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);

  const firePulse = (ev: (typeof PULSE_EVENTS)[number]) => {
    setPlatform(ev.platform);
    setMuted(ev.muted);
    setActivePulseId(ev.id);
    setPulseText(ev.text);
    setPulseAutoHide(true);
  };

  useEffect(() => {
    if (tab !== 'doorway' || !pulseText || !pulseAutoHide) return;
    const t = setTimeout(() => {
      setPulseText(null);
      setActivePulseId(null);
      setPulseAutoHide(false);
    }, 2800);
    return () => clearTimeout(t);
  }, [tab, pulseText, pulseAutoHide]);

  const selectMode = (next: MirrorTab) => {
    setTab(next);
    if (next === 'airlock') {
      setExitNote(null);
      setAirlockOpen(true);
      setCountdown(3);
    }
  };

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

  useEffect(() => {
    if (tab !== 'airlock' || !airlockOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAirlockOpen(false);
        setExitNote('Dismissed with Esc · re-arms in 20m');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tab, airlockOpen]);

  return (
    <section id="mirror" className="flex flex-col gap-7 py-16 sm:py-20">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h2 className="m-0 text-balance text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[40px]">
          Opt-in cues while watching.
        </h2>
        <span className="text-xs text-muted-foreground">
          Off by default · isolated from page scripts
        </span>
      </div>

      {/* Full-width ruled blueprint container: stays side-by-side from md (768px) upward */}
      <div
        ref={stageRef}
        className="grid grid-cols-1 overflow-hidden rounded-[16px] border bg-raised md:grid-cols-[minmax(0,1fr)_316px] lg:grid-cols-[minmax(0,1fr)_348px]"
        style={{ boxShadow: 'var(--shadow-shot)' }}
      >
        {/* Left: Desktop Chrome viewport with dot-matrix well + Paper Shaders cinema reel + frosted Shadow DOM overlay */}
        <div className="flex flex-col border-b md:border-b-0 md:border-r">
          <div className="flex items-center justify-between gap-3 border-b bg-surface/85 px-4 py-2.5 text-xs">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
              <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
              <span className="h-2.5 w-2.5 rounded-full bg-border-strong" />
            </div>
            <div className="flex min-w-0 items-center gap-2 rounded-full border bg-raised px-3 py-1 font-mono text-[11px] text-muted-foreground">
              <PlatformMark platform={platform} size={12} className="shrink-0" />
              <span className="truncate">
                {platform === 'youtube' ? 'youtube.com/shorts/d9xK2m' : 'instagram.com/reels/r8vP4q'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMotionPaused((v) => !v)}
              aria-pressed={motionPaused}
              aria-label={motionPaused ? 'Play ambient reel backdrop' : 'Pause ambient reel backdrop'}
              className="h-7 cursor-pointer rounded-md border bg-raised px-2.5 text-xs text-muted-foreground transition-colors hover:text-foreground motion-reduce:transition-none"
            >
              {motionPaused ? 'Play' : 'Pause'}
            </button>
          </div>

          <div
            style={{
              backgroundColor: 'var(--reel-bot)',
              backgroundImage: 'radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)',
              backgroundSize: '18px 18px',
              color: 'var(--reel-ink)',
            }}
            className="relative flex min-h-[396px] flex-1 items-center justify-center overflow-hidden px-6 py-6"
          >
            {/* 9:16 Cinema Reel powered by Paper Shaders GrainGradient (WebGL2) */}
            <div
              className="relative isolate flex h-[328px] w-[196px] flex-col justify-between overflow-hidden rounded-[16px] border border-white/18 p-3.5"
              style={{
                background: platform === 'youtube'
                  ? 'linear-gradient(155deg, #1d3566 0%, #15223b 60%, #4d2532 100%)'
                  : 'linear-gradient(155deg, #2a1847 0%, #1a1b33 60%, #6b2948 100%)',
                boxShadow: '0 14px 36px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.18)',
              }}
              aria-hidden="true"
            >
              {hydrated ? (
                <GrainGradient
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  colorBack={platform === 'youtube' ? '#0d1220' : '#130d20'}
                  colors={platform === 'youtube' ? YT_COLORS : IG_COLORS}
                  softness={0.68}
                  intensity={0.45}
                  noise={0.28}
                  shape="corners"
                  speed={shaderSpeed}
                />
              ) : null}

              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/35" />

              <div className="relative z-10 flex items-center justify-between text-[10px]">
                <span className="rounded-full bg-black/35 px-2 py-0.5 font-medium backdrop-blur-sm">
                  {platform === 'youtube' ? 'Shorts' : 'Reels'}
                </span>
                <span className="rounded-full bg-black/35 px-2 py-0.5 font-mono text-white/80 backdrop-blur-sm">
                  {muted || (tab === 'edge' && edgeSoft) ? 'muted' : 'audio'}
                </span>
              </div>

              <div className="relative z-10 flex items-end justify-between gap-2">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate text-[11px] font-medium text-white">
                    {platform === 'youtube' ? '@studio_clip' : '@reel_cut'}
                  </span>
                  <span className="truncate text-[10px] text-white/75">
                    {platform === 'youtube' ? 'Late-night synth loop · 0:42' : '30s street coffee pour'}
                  </span>
                  <div className="mt-1 h-[2px] w-full overflow-hidden rounded-full bg-white/25">
                    <div className="h-full w-3/5 bg-white" />
                  </div>
                </div>
                <div className="flex flex-col items-center gap-2 text-white/80">
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-3.5 w-3.5">
                    <path d="M8 13.4s-4.8-3-4.8-6.4a2.8 2.8 0 0 1 4.8-2 2.8 2.8 0 0 1 4.8 2c0 3.4-4.8 6.4-4.8 6.4Z" />
                  </svg>
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-3.5 w-3.5">
                    <path d="M3 4.2h10v6.6H6.5L3 13.4V4.2Z" />
                  </svg>
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-3.5 w-3.5">
                    <path d="M13 3 7.2 8.8M13 3l-3.6 10-2.2-4.2L3 6.6 13 3Z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* 3px Edge breath on the real right edge of the browser viewport */}
            {tab === 'edge' ? (
              <span
                className="pointer-events-none absolute bottom-0 right-0 z-20 w-[3px] transition-[height,background-color] duration-200 motion-reduce:transition-none"
                style={{
                  height: `${edgePct}%`,
                  background: edgeSoft
                    ? 'repeating-linear-gradient(to top, var(--reel-muted) 0 4px, transparent 4px 8px)'
                    : edgeMin >= 15
                      ? 'var(--pull-watched)'
                      : 'var(--reel-ink)',
                }}
                aria-hidden="true"
              />
            ) : null}

            {/* Doorway pulse — frosted-rim Shadow DOM overlay */}
            <AnimatePresence initial={false}>
              {tab === 'doorway' && pulseText ? (
                <m.div
                  key={pulseText}
                  role="status"
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } }}
                  exit={{ opacity: 0, y: 3, transition: { duration: 0.14, ease: 'easeIn' } }}
                  style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22), 0 12px 32px rgba(0,0,0,0.6)' }}
                  className="absolute bottom-4 right-4 z-20 max-w-[calc(100%-2rem)] overflow-hidden rounded-[9px] border border-white/22 bg-[#0d1016]/94 px-3.5 py-2 font-mono text-xs text-white backdrop-blur-xl"
                >
                  {pulseText}
                  {pulseAutoHide ? (
                    <m.span
                      initial={{ scaleX: 1 }}
                      animate={{ scaleX: 0 }}
                      transition={{ duration: 2.8, ease: 'linear' }}
                      className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-white/50"
                    />
                  ) : null}
                </m.div>
              ) : null}
            </AnimatePresence>

            {/* Counter corner readout */}
            {tab === 'counter' && !pillHidden ? (
              <button
                type="button"
                onClick={() => setPillHidden(true)}
                title="Click to hide for this sitting"
                style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22), 0 12px 32px rgba(0,0,0,0.6)' }}
                className="absolute bottom-4 right-4 z-20 inline-flex cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-[9px] border border-white/22 bg-[#0d1016]/94 px-3.5 py-2 font-mono text-xs text-white backdrop-blur-xl transition-transform active:scale-[0.98] motion-reduce:transition-none"
              >
                <span className="font-semibold text-white">16m</span>
                <span className="opacity-75">12 watched · 5 skipped · 2 apps</span>
              </button>
            ) : null}

            {/* 3-second Airlock — frosted-rim Shadow DOM card */}
            <AnimatePresence initial={false}>
              {tab === 'airlock' && airlockOpen ? (
                <m.div
                  role="status"
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] } }}
                  exit={{ opacity: 0, y: 4, transition: { duration: 0.11, ease: 'easeIn' } }}
                  style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.24), 0 18px 44px rgba(0,0,0,0.7)' }}
                  className="absolute bottom-4 right-4 z-20 w-[min(296px,calc(100%-2rem))] rounded-[12px] border border-white/24 bg-[#0d1016]/95 p-4 text-white backdrop-blur-xl"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="font-sans text-2xl font-semibold tabular-nums">15m</span>
                    <span className="font-mono text-xs opacity-70">00:48 now</span>
                    <button
                      type="button"
                      onClick={() => { setAirlockOpen(false); setExitNote('Dismissed · re-arms in 20m'); }}
                      aria-label="Dismiss pause prompt"
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] opacity-75 transition-opacity hover:opacity-100 motion-reduce:transition-none"
                    >
                      <IconClose />
                    </button>
                  </div>
                  <p className="m-0 mb-3.5 text-xs leading-relaxed opacity-75">
                    18 reels (9 skipped &lt;3s · 2 apps).
                  </p>
                  <div className="flex items-center gap-4 text-xs">
                    <button
                      type="button"
                      onClick={() => { setAirlockOpen(false); setExitNote('Returned to previous non-reel tab'); }}
                      className="h-8 cursor-pointer rounded-[6px] bg-white px-3 font-medium text-black transition-transform active:scale-[0.98] motion-reduce:transition-none"
                    >
                      Step out
                    </button>
                    <button
                      type="button"
                      disabled={countdown > 0}
                      onClick={() => { setAirlockOpen(false); setExitNote('Continuing · next at 35m'); }}
                      className="h-8 cursor-pointer text-left tabular-nums opacity-80 enabled:hover:opacity-100 disabled:cursor-default disabled:opacity-45"
                    >
                      {countdown > 0 ? `Keep watching (${countdown}s)` : 'Keep watching'}
                    </button>
                  </div>
                </m.div>
              ) : null}
            </AnimatePresence>
          </div>
        </div>

        {/* Right: Kokonut-style catalog-numbered mode rail + live Shadow DOM inspector footer */}
        <div className="flex flex-col bg-raised">
          <div className="flex flex-col divide-y" role="region" aria-label="Reel Mirror modes">
            {MODES.map((mode) => {
              const active = tab === mode.id;
              const panelId = `mirror-mode-${mode.id}`;
              return (
                <div
                  key={mode.id}
                  className={cn(
                    'flex flex-col transition-colors duration-150 motion-reduce:transition-none',
                    active ? 'bg-surface/55' : 'bg-raised hover:bg-surface/30',
                  )}
                >
                  <button
                    type="button"
                    aria-expanded={active}
                    aria-controls={panelId}
                    onClick={() => selectMode(mode.id)}
                    className="flex w-full cursor-pointer items-start justify-between gap-3 px-4 py-3 text-left"
                  >
                    <div className="flex items-start gap-2.5">
                      <span className={cn('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border', active ? 'border-foreground bg-foreground text-background' : 'border-border bg-surface text-muted-foreground')}>
                        <ModeIcon d={mode.icon} />
                      </span>
                      <div className="flex flex-col gap-0.5">
                        <span className="text-xs font-semibold text-foreground">{mode.label}</span>
                        <span className="text-xs leading-snug text-muted-foreground">{mode.blurb}</span>
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-muted-foreground">{mode.code}</span>
                  </button>

                  {active ? (
                    <div id={panelId} className="flex flex-col gap-2.5 px-4 pb-3.5 pt-0.5">
                      {mode.id === 'doorway' ? (
                        <div className="flex flex-wrap gap-1.5">
                          {PULSE_EVENTS.map((ev) => (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() => firePulse(ev)}
                              aria-pressed={activePulseId === ev.id}
                              className={cn(
                                'h-7 cursor-pointer rounded-[6px] border px-2.5 text-xs transition-colors motion-reduce:transition-none',
                                activePulseId === ev.id
                                  ? 'border-foreground bg-foreground font-medium text-background hover:opacity-90'
                                  : 'border-border-strong bg-raised text-foreground hover:bg-surface',
                              )}
                            >
                              {ev.label}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => { setPulseText(null); setActivePulseId(null); setPulseAutoHide(false); }}
                            aria-pressed={pulseText === null}
                            className={cn(
                              'h-7 cursor-pointer rounded-[6px] border px-2.5 text-xs transition-colors motion-reduce:transition-none',
                              pulseText === null
                                ? 'border-foreground bg-foreground font-medium text-background hover:opacity-90'
                                : 'border-border bg-transparent text-muted-foreground hover:text-foreground',
                            )}
                          >
                            Idle
                          </button>
                        </div>
                      ) : null}

                      {mode.id === 'airlock' ? (
                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={triggerAirlock}
                            className="h-7 cursor-pointer rounded-[6px] border border-foreground bg-foreground px-3 text-xs font-medium text-background transition-opacity hover:opacity-90 motion-reduce:transition-none"
                          >
                            Replay 3s
                          </button>
                          <span className="text-xs text-muted-foreground">
                            {exitNote ?? 'Press Esc to dismiss'}
                          </span>
                        </div>
                      ) : null}

                      {mode.id === 'edge' ? (
                        <div className="flex flex-col gap-2.5">
                          <label className="flex items-center justify-between gap-3 text-xs tabular-nums text-muted-foreground">
                            <span className={edgeMin >= 15 ? 'font-medium text-pull-watched' : 'text-foreground'}>{edgeMin}m</span>
                            <input
                              type="range"
                              min={2}
                              max={20}
                              step={1}
                              value={edgeMin}
                              onChange={(e) => setEdgeMin(Number(e.target.value))}
                              className="flex-1 accent-foreground"
                            />
                            <button
                              type="button"
                              onClick={() => setEdgeSoft((v) => !v)}
                              aria-pressed={edgeSoft}
                              className={cn(
                                'h-7 cursor-pointer rounded-[6px] border px-2.5 text-xs transition-colors motion-reduce:transition-none',
                                edgeSoft ? 'border-foreground bg-foreground text-background' : 'border-border-strong bg-raised text-foreground',
                              )}
                            >
                              {edgeSoft ? 'Muted' : 'Audio'}
                            </button>
                          </label>
                        </div>
                      ) : null}

                      {mode.id === 'counter' ? (
                        <div>
                          <button
                            type="button"
                            onClick={() => setPillHidden((v) => !v)}
                            className="h-7 cursor-pointer rounded-[6px] border border-border-strong bg-raised px-3 text-xs text-foreground transition-colors hover:bg-surface motion-reduce:transition-none"
                          >
                            {pillHidden ? 'Show counter' : 'Hide counter'}
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          {/* Live Shadow DOM state readout anchored cleanly to the rail bottom */}
          <div className="mt-auto flex flex-col gap-1 border-t bg-surface/65 px-4 py-3 font-mono text-[11px]">
            <div className="flex items-center justify-between gap-2 text-muted-foreground">
              <span className="text-foreground">&lt;dg-mirror&gt;</span>
              <span>shadowRoot: closed</span>
            </div>
            <div className="truncate text-muted-foreground">
              {tab === 'doorway'
                ? pulseText
                  ? `visible · ${pulseAutoHide ? '2.8s pulse' : 'pinned preview'}`
                  : 'idle · 0 visible nodes'
                : tab === 'airlock'
                  ? airlockOpen
                    ? `lock: ${countdown > 0 ? `${countdown}s remaining` : 'unlocked'} · Esc armed`
                    : 'dismissed · re-arms at 35m'
                  : tab === 'edge'
                    ? `3px bar · height ${edgePct}% · ${edgeSoft ? 'dashed muted' : edgeMin >= 15 ? 'long sitting blue' : 'solid ink'}`
                    : pillHidden
                      ? 'hidden for this sitting'
                      : 'corner pill · click to hide'}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
