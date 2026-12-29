// Local install guide (Live build / Sample fixtures toggle) + editorial 14-day Pattern Brief viewer.

import { useState } from 'react';

import { SAMPLE_PATTERN_BRIEF } from '../data/specimen';
import { cn } from '../lib/cn';
import { HighlightedMarkdown, HighlightedShell } from './codeTokens';
import { CopyButton } from './craft';
import { IconArrowUpRight } from './icons';

const CMD_LIVE = `git clone https://github.com/OussemaJaouadi/DoomGauge
cd DoomGauge && bun install && bun run build`;

const CMD_FIXTURES = `git clone https://github.com/OussemaJaouadi/DoomGauge
cd DoomGauge && bun install && bun run build:fixtures`;

const BRIEF_ROWS: readonly { label: string; value: string; icon: string }[] = [
  { label: 'Time split', value: '31 short breaks · 7 long sittings (58% of time)', icon: 'M2 5h12M2 11h7' },
  { label: 'Watch rhythm', value: '312 watched (38 looped) · 174 skipped (<3s) · 9 app switches', icon: 'M2.5 8h3l1.5-3.5 2.5 7L11 8h2.5' },
  { label: 'Returns', value: '14 returns within 15m (5 within 5m, 8 after closing tab)', icon: 'M11 4.5A4.5 4.5 0 1 0 12.2 9M11 2v2.8H8.2' },
  { label: 'Quiet gaps', value: 'Browser open with zero reels during 64% of 22 stretches', icon: 'M8 2.5v11M3.5 8h9' },
];

function RowIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground">
      <path d={d} />
    </svg>
  );
}

export function InstallStrip() {
  const [buildMode, setBuildMode] = useState<'live' | 'fixtures'>('live');
  const [briefMode, setBriefMode] = useState<'preview' | 'raw'>('preview');

  const cmd = buildMode === 'live' ? CMD_LIVE : CMD_FIXTURES;
  const outDir = buildMode === 'live' ? '.output/chrome-mv3' : '.output-fixtures/chrome-mv3';

  return (
    <section id="install" className="flex flex-col gap-7 py-16 sm:py-20">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="m-0 text-balance text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[40px]">
          Build locally from source.
        </h2>

        <a
          href="https://github.com/OussemaJaouadi/DoomGauge"
          target="_blank"
          rel="noopener noreferrer"
          className="group inline-flex h-10 items-center gap-1.5 rounded-full border border-border-strong bg-raised px-4 text-sm font-medium text-foreground no-underline transition-[background-color,transform] duration-150 hover:bg-[var(--hover-surface)] active:scale-[0.98] motion-reduce:transition-none"
        >
          <span>View source on GitHub</span>
          <IconArrowUpRight className="shrink-0 text-muted-foreground transition-transform duration-150 group-hover:-translate-y-px group-hover:translate-x-px motion-reduce:transition-none" />
        </a>
      </div>

      {/* Matched-height 2-column architectural cards — single crisp border level, zero box-in-box clutter */}
      <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2">
        {/* Left: Clone, build & load unpacked */}
        <div
          className="flex flex-col overflow-hidden rounded-[14px] border bg-raised"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-surface/55 px-5 py-3">
            <div className="inline-flex rounded-[8px] border bg-surface p-0.5 text-xs" role="group" aria-label="Build target">
              {(['live', 'fixtures'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={buildMode === mode}
                  onClick={() => setBuildMode(mode)}
                  className={cn(
                    'h-7 cursor-pointer rounded-[6px] px-3 transition-colors motion-reduce:transition-none',
                    buildMode === mode ? 'bg-raised font-medium text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {mode === 'live' ? 'Live build' : 'Sample fixtures'}
                </button>
              ))}
            </div>
            <CopyButton value={cmd} label="Copy" copiedLabel="Copied" className="h-8 min-w-[84px]" />
          </div>

          <div className="flex flex-1 flex-col divide-y">
            <div className="flex flex-col gap-3 px-5 py-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">Clone and build</span>
                <span className="font-mono text-[11px] text-muted-foreground">01</span>
              </div>
              <HighlightedShell code={cmd} className="border bg-surface/75 text-[11px]" />
            </div>

            <div className="flex flex-1 flex-col justify-center gap-3 px-5 py-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">Load unpacked in Chrome</span>
                <span className="font-mono text-[11px] text-muted-foreground">02</span>
              </div>
              <ol className="m-0 flex list-none flex-col gap-2.5 p-0 text-xs leading-relaxed text-muted-foreground">
                <li className="flex flex-wrap items-center gap-1.5">
                  <span>Open</span>
                  <code className="rounded-[5px] border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-foreground">chrome://extensions</code>
                  <span>and turn on <strong className="font-medium text-foreground">Developer mode</strong>.</span>
                </li>
                <li className="flex flex-wrap items-center gap-1.5">
                  <span>Click <strong className="font-medium text-foreground">Load unpacked</strong> and pick</span>
                  <code className="rounded-[5px] border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-foreground">{outDir}</code>
                  <span className="text-[11px] text-faint">({buildMode === 'live' ? 'tracks live' : '90d sample data'}).</span>
                </li>
              </ol>
            </div>
          </div>

          <div className="mt-auto flex items-center justify-between border-t bg-surface/45 px-5 py-2.5 text-xs text-muted-foreground">
            <span>Chrome MV3 · Bun</span>
            <span className="font-medium text-foreground">Stays in this browser</span>
          </div>
        </div>

        {/* Right: 14-day Pattern Brief — ruled editorial summary sheet directly on the card */}
        <div
          className="flex flex-col overflow-hidden rounded-[14px] border bg-raised"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-surface/55 px-5 py-3">
            <div className="flex items-center gap-2">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-muted-foreground">
                <path d="M4 2.2h5.2l2.8 2.8v8.8H4V2.2Z" />
                <path d="M9 2.2V5h3M5.8 8h4.4M5.8 10.5h3" />
              </svg>
              <span className="font-mono text-xs font-medium text-foreground">pattern-brief.md</span>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-[8px] border bg-surface p-0.5 text-xs" role="group" aria-label="Pattern brief view">
                {(['preview', 'raw'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={briefMode === m}
                    onClick={() => setBriefMode(m)}
                    className={cn(
                      'h-7 cursor-pointer rounded-[6px] px-2.5 transition-colors duration-150 motion-reduce:transition-none',
                      briefMode === m ? 'bg-raised font-medium text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {m === 'preview' ? 'Preview' : 'Raw'}
                  </button>
                ))}
              </div>
              <CopyButton value={SAMPLE_PATTERN_BRIEF} label="Copy .md" copiedLabel="Copied" className="h-8 min-w-[92px]" />
            </div>
          </div>

          {briefMode === 'preview' ? (
            <div className="flex flex-1 flex-col divide-y">
              <div className="grid grid-cols-2 divide-x border-b-0 bg-surface/30 sm:grid-cols-4">
                <div className="flex flex-col gap-0.5 px-4 py-3">
                  <span className="text-[11px] text-muted-foreground">Active days</span>
                  <span className="text-sm font-semibold tabular-nums text-foreground">13 / 14</span>
                </div>
                <div className="flex flex-col gap-0.5 px-4 py-3">
                  <span className="text-[11px] text-muted-foreground">Total time</span>
                  <span className="text-sm font-semibold tabular-nums text-foreground">7h 28m</span>
                </div>
                <div className="flex flex-col gap-0.5 border-t px-4 py-3 sm:border-t-0">
                  <span className="text-[11px] text-muted-foreground">Long sittings</span>
                  <span className="text-sm font-semibold tabular-nums text-pull-watched">7</span>
                </div>
                <div className="flex flex-col gap-0.5 border-t px-4 py-3 sm:border-t-0">
                  <span className="text-[11px] text-muted-foreground">Skipped &lt;3s</span>
                  <span className="text-sm font-semibold tabular-nums text-foreground">36%</span>
                </div>
              </div>

              <ul className="m-0 flex flex-1 list-none flex-col justify-center divide-y p-0 text-xs leading-relaxed">
                {BRIEF_ROWS.map((row) => (
                  <li key={row.label} className="grid grid-cols-[120px_minmax(0,1fr)] items-start gap-3 px-5 py-3">
                    <span className="inline-flex items-center gap-2 font-medium text-foreground">
                      <RowIcon d={row.icon} />
                      <span>{row.label}</span>
                    </span>
                    <span className="tabular-nums text-muted-foreground">{row.value}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="flex flex-1 flex-col p-4">
              <HighlightedMarkdown code={SAMPLE_PATTERN_BRIEF} className="max-h-[300px] flex-1" />
            </div>
          )}

          <div className="mt-auto flex items-center justify-between border-t bg-surface/45 px-5 py-2.5 text-xs text-muted-foreground">
            <span className="tabular-nums">Wind-down 00:00</span>
            <span className="font-medium text-foreground">No video IDs or URLs exported</span>
          </div>
        </div>
      </div>
    </section>
  );
}
