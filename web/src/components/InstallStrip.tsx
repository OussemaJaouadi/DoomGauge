// Clean local installation flow + syntax-highlighted Pattern Brief Markdown preview.
// No nested cards-inside-cards, no 2x2 KPI bento filler, no unnecessary repo links.

import { SAMPLE_PATTERN_BRIEF } from '../data/specimen';
import { HighlightedInstallCommand, HighlightedPatternBrief } from './codeTokens';
import { CopyButton } from './craft';
import { IconArrowUpRight } from './icons';

const INSTALL_CMD = `git clone https://github.com/OussemaJaouadi/DoomGauge.git
cd DoomGauge && bun install && bun run build`;

export function InstallStrip() {
  return (
    <section id="install" className="flex flex-col gap-12 py-20">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-col gap-2.5">
          <h2 className="m-0 text-balance text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[42px]">
            Build locally. Own every row.
          </h2>
          <p className="m-0 max-w-[56ch] text-pretty text-base leading-relaxed text-muted-foreground">
            Distributed directly as source instead of the Chrome Web Store. Export full JSON backups or copy a 14-day Markdown brief anytime.
          </p>
        </div>

        <a
          href="https://github.com/OussemaJaouadi/DoomGauge"
          target="_blank"
          rel="noreferrer"
          className="group inline-flex h-10 items-center gap-1.5 rounded-full border border-border-strong bg-raised px-4 text-sm font-medium text-foreground no-underline transition-[background-color,transform] duration-150 hover:bg-[var(--hover-surface)] active:scale-[0.98] motion-reduce:transition-none"
        >
          <span>View source on GitHub</span>
          <IconArrowUpRight className="shrink-0 text-muted-foreground transition-transform duration-150 group-hover:-translate-y-px group-hover:translate-x-px motion-reduce:transition-none" />
        </a>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-start">
        {/* Left: Clean 2-step source build (flat surface, zero nested cards) */}
        <div
          className="flex min-w-0 flex-col gap-5 rounded-[14px] border bg-raised p-6"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-semibold text-foreground">1. Clone and build</span>
            <CopyButton value={INSTALL_CMD} label="Copy" copiedLabel="Copied" />
          </div>

          <HighlightedInstallCommand />

          <div className="flex flex-col gap-1.5 border-t pt-4">
            <span className="text-sm font-semibold text-foreground">2. Load unpacked in Chrome</span>
            <p className="m-0 text-sm leading-relaxed text-muted-foreground">
              Open <code className="font-mono text-xs text-foreground">chrome://extensions</code>, enable Developer mode, click Load unpacked, and select <code className="font-mono text-xs text-foreground">.output/chrome-mv3</code>. Want sample data first? Run <code className="font-mono text-xs text-foreground">bun run build:fixtures</code>.
            </p>
          </div>
        </div>

        {/* Right: Syntax-highlighted real Markdown Pattern Brief (replaces KPI bento + nested card) */}
        <div
          className="flex min-w-0 flex-col gap-5 rounded-[14px] border bg-raised p-6"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-sm font-semibold text-foreground">14-day Pattern Brief</span>
              <span className="text-xs text-muted-foreground">Paste into a journal or coach note without sharing what you watched</span>
            </div>
            <CopyButton value={SAMPLE_PATTERN_BRIEF} label="Copy .md" copiedLabel="Copied" />
          </div>

          <HighlightedPatternBrief />

          <p className="m-0 text-xs text-muted-foreground">
            Exported locally as <code className="font-mono text-foreground">doomgauge-brief-YYYY-MM-DD.md</code> with zero reel IDs or video URLs.
          </p>
        </div>
      </div>
    </section>
  );
}
