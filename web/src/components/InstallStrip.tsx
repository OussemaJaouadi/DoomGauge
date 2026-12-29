// Local build instructions + verbatim syntax-highlighted 14-day Pattern Brief preview.

import { SAMPLE_PATTERN_BRIEF } from '../data/specimen';
import { HighlightedMarkdown, HighlightedShell } from './codeTokens';
import { CopyButton } from './craft';
import { IconArrowUpRight } from './icons';

const INSTALL_CMD = `git clone https://github.com/OussemaJaouadi/DoomGauge.git
cd DoomGauge && bun install && bun run build`;

export function InstallStrip() {
  return (
    <section id="install" className="flex flex-col gap-10 py-20">
      <div className="flex flex-wrap items-center justify-between gap-6">
        <h2 className="m-0 text-balance text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[42px]">
          Build from source and keep your data.
        </h2>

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
        <div
          className="flex min-w-0 flex-col gap-5 rounded-[14px] border bg-raised p-6"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-semibold text-foreground">1. Clone and build</span>
            <CopyButton value={INSTALL_CMD} label="Copy" copiedLabel="Copied" />
          </div>

          <HighlightedShell code={INSTALL_CMD} />

          <div className="flex flex-col gap-1.5 border-t pt-4">
            <span className="text-sm font-semibold text-foreground">2. Load unpacked in Chrome</span>
            <p className="m-0 text-sm leading-relaxed text-muted-foreground">
              Open <code className="font-mono text-xs text-foreground">chrome://extensions</code>, turn on Developer mode, click Load unpacked, and pick <code className="font-mono text-xs text-foreground">.output/chrome-mv3</code>. Run <code className="font-mono text-xs text-foreground">bun run build:fixtures</code> to inspect sample data first.
            </p>
          </div>
        </div>

        <div
          className="flex min-w-0 flex-col gap-4 rounded-[14px] border bg-raised p-6"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-semibold text-foreground">14-day Pattern Brief</span>
            <CopyButton value={SAMPLE_PATTERN_BRIEF} label="Copy .md" copiedLabel="Copied" />
          </div>

          <HighlightedMarkdown code={SAMPLE_PATTERN_BRIEF} />
        </div>
      </div>
    </section>
  );
}
