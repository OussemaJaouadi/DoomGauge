// Multi-browser direct download (Chrome, Firefox, Edge, Safari) + Build from source + 14-day Pattern Brief viewer.

import { useState } from 'react';

import { SAMPLE_PATTERN_BRIEF } from '../data/specimen';
import { cn } from '../lib/cn';
import { HighlightedMarkdown, HighlightedShell } from './codeTokens';
import { CopyButton } from './craft';
import { IconArrowDown, IconArrowUpRight } from './icons';

const RELEASES_BASE = 'https://github.com/OussemaJaouadi/DoomGauge/releases/latest';

type BrowserId = 'chrome' | 'firefox' | 'edge' | 'safari';

const BROWSERS: readonly {
  id: BrowserId;
  name: string;
  engines: string;
  file: string;
  href: string;
  stepUrl: string;
  stepText: string;
  icon: string;
}[] = [
  {
    id: 'chrome',
    name: 'Chrome & Chromium',
    engines: 'Brave, Arc, Vivaldi, Opera',
    file: 'doomgauge-chrome.zip',
    href: `${RELEASES_BASE}/download/doomgauge-chrome.zip`,
    stepUrl: 'chrome://extensions',
    stepText: 'Unzip → Developer mode → Load unpacked.',
    icon: 'M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12Zm0-3.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Zm0-5h5.5M5.8 9.2 3.2 4.8M10.2 9.2 7.5 13.8',
  },
  {
    id: 'firefox',
    name: 'Firefox 121+',
    engines: 'Zen, Floorp, LibreWolf',
    file: 'doomgauge-firefox.xpi',
    href: `${RELEASES_BASE}/download/doomgauge-firefox.xpi`,
    stepUrl: 'about:debugging',
    stepText: 'This Firefox → Load Temporary Add-on (or install .xpi in Dev/LibreWolf).',
    icon: 'M12.5 5.4A5.5 5.5 0 1 0 13.3 9c0-1.6-.6-3-1.6-4-.2 1.2-1 2.2-2.2 2.4.3-1-.1-2-1-2.6-.7.8-1 1.8-.8 2.9-.8-.3-1.3-1-1.4-1.9A4 4 0 1 0 11.4 10',
  },
  {
    id: 'edge',
    name: 'Microsoft Edge',
    engines: 'Windows, macOS, Linux',
    file: 'doomgauge-edge.zip',
    href: `${RELEASES_BASE}/download/doomgauge-edge.zip`,
    stepUrl: 'edge://extensions',
    stepText: 'Unzip → Developer mode → Load unpacked.',
    icon: 'M13.5 9.2a5.5 5.5 0 1 0-4.2 4.6c-2.5-.3-3.6-2.4-2.8-4.5.7-1.9 3-2.6 4.8-1.6 1 .5 1.8 1.5 2.2 1.5Z',
  },
  {
    id: 'safari',
    name: 'Safari',
    engines: 'macOS WebExtension',
    file: 'doomgauge-safari.zip',
    href: `${RELEASES_BASE}/download/doomgauge-safari.zip`,
    stepUrl: 'xcrun safari-web-extension-converter',
    stepText: 'Unzip and convert into a local Safari extension app.',
    icon: 'M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12Zm2.6-8.6L6.7 6.7 5.4 10.6l3.9-1.3 1.3-3.9Z',
  },
];

const CMD_LIVE = `git clone https://github.com/OussemaJaouadi/DoomGauge
cd DoomGauge && bun install && bun run zip:all`;

const CMD_FIXTURES = `git clone https://github.com/OussemaJaouadi/DoomGauge
cd DoomGauge && bun install && bun run build:fixtures`;

const BRIEF_ROWS: readonly { label: string; value: string; icon: string }[] = [
  { label: 'Time split', value: '31 short breaks · 7 long sittings (58% of time)', icon: 'M2 5h12M2 11h7' },
  { label: 'Watch rhythm', value: '312 watched (38 looped) · 174 skipped (<3s) · 9 app switches', icon: 'M2.5 8h3l1.5-3.5 2.5 7L11 8h2.5' },
  { label: 'Returns', value: '14 returns within 15m (5 within 5m, 8 after closing tab)', icon: 'M11 4.5A4.5 4.5 0 1 0 12.2 9M11 2v2.8H8.2' },
  { label: 'Quiet gaps', value: 'Browser open with zero reels during 64% of 22 stretches', icon: 'M8 2.5v11M3.5 8h9' },
];

function MiniIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-3.5 w-3.5 shrink-0">
      <path d={d} />
    </svg>
  );
}

export function InstallStrip() {
  const [installTab, setInstallTab] = useState<'download' | 'source'>('download');
  const [selectedBrowser, setSelectedBrowser] = useState<BrowserId>('chrome');
  const [buildMode, setBuildMode] = useState<'live' | 'fixtures'>('live');
  const [briefMode, setBriefMode] = useState<'preview' | 'raw'>('preview');

  const activeBrowser = BROWSERS.find((b) => b.id === selectedBrowser) ?? BROWSERS[0]!;
  const cmd = buildMode === 'live' ? CMD_LIVE : CMD_FIXTURES;

  return (
    <section id="install" className="flex flex-col gap-7 py-16 sm:py-20">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h2 className="m-0 text-balance text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[40px]">
            Download directly or build from source.
          </h2>
          <p className="m-0 text-sm text-muted-foreground">
            OS-independent packages for Windows, macOS, and Linux — no build tools needed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={RELEASES_BASE}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex h-10 items-center gap-1.5 rounded-full bg-foreground px-4 text-sm font-medium text-background no-underline transition-[opacity,transform] duration-150 hover:opacity-90 active:scale-[0.98] motion-reduce:transition-none"
          >
            <span>All releases</span>
            <IconArrowUpRight className="shrink-0 opacity-80 transition-transform duration-150 group-hover:-translate-y-px group-hover:translate-x-px motion-reduce:transition-none" />
          </a>
          <a
            href="https://github.com/OussemaJaouadi/DoomGauge"
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex h-10 items-center gap-1.5 rounded-full border border-border-strong bg-raised px-4 text-sm font-medium text-foreground no-underline transition-[background-color,transform] duration-150 hover:bg-[var(--hover-surface)] active:scale-[0.98] motion-reduce:transition-none"
          >
            <span>View source</span>
            <IconArrowUpRight className="shrink-0 text-muted-foreground transition-transform duration-150 group-hover:-translate-y-px group-hover:translate-x-px motion-reduce:transition-none" />
          </a>
        </div>
      </div>

      {/* Matched-height 2-column architectural cards */}
      <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2">
        {/* Left: Direct browser downloads (default) <-> Build from source */}
        <div
          className="flex flex-col overflow-hidden rounded-[14px] border bg-raised"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-surface/55 px-5 py-3">
            <div className="inline-flex rounded-[8px] border bg-surface p-0.5 text-xs" role="group" aria-label="Install method">
              {([
                { id: 'download', label: 'Direct download' },
                { id: 'source', label: 'Build from source' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={installTab === tab.id}
                  onClick={() => setInstallTab(tab.id)}
                  className={cn(
                    'h-7 cursor-pointer rounded-[6px] px-3 transition-colors motion-reduce:transition-none',
                    installTab === tab.id ? 'bg-raised font-medium text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {installTab === 'download' ? (
              <a
                href={`${RELEASES_BASE}/download/SHA256SUMS.txt`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[11px] text-muted-foreground no-underline transition-colors hover:text-foreground motion-reduce:transition-none"
              >
                SHA256SUMS
              </a>
            ) : (
              <CopyButton value={cmd} label="Copy" copiedLabel="Copied" className="h-8 min-w-[84px]" />
            )}
          </div>

          {installTab === 'download' ? (
            <div className="flex flex-1 flex-col divide-y">
              <div className="flex flex-1 flex-col divide-y">
                {BROWSERS.map((browser) => {
                  const active = browser.id === selectedBrowser;
                  return (
                    <div
                      key={browser.id}
                      onMouseEnter={() => setSelectedBrowser(browser.id)}
                      onFocus={() => setSelectedBrowser(browser.id)}
                      className={cn(
                        'flex items-center justify-between gap-3 px-5 py-3 transition-colors motion-reduce:transition-none',
                        active ? 'bg-surface/45' : 'hover:bg-surface/30',
                      )}
                    >
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedBrowser(browser.id)}
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
                      >
                        <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-md border', active ? 'border-foreground bg-foreground text-background' : 'border-border bg-surface text-muted-foreground')}>
                          <MiniIcon d={browser.icon} />
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate text-xs font-semibold text-foreground">{browser.name}</span>
                          <span className="truncate text-[11px] text-muted-foreground">{browser.engines}</span>
                        </span>
                      </button>

                      <a
                        href={browser.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[6px] border border-border-strong bg-raised px-2.5 text-xs font-medium text-foreground no-underline transition-colors hover:border-foreground hover:bg-foreground hover:text-background motion-reduce:transition-none"
                      >
                        <IconArrowDown className="h-3 w-3 shrink-0" />
                        <span className="font-mono text-[11px]">{browser.file.replace('doomgauge-', '')}</span>
                      </a>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 bg-surface/30 px-5 py-3 text-xs text-muted-foreground">
                <code className="rounded-[5px] border bg-raised px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                  {activeBrowser.stepUrl}
                </code>
                <span>{activeBrowser.stepText}</span>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col divide-y">
              <div className="flex flex-col gap-3 px-5 py-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">Build all targets</span>
                  <div className="inline-flex rounded-[7px] border bg-surface p-0.5 text-[11px]" role="group" aria-label="Build target">
                    {(['live', 'fixtures'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={buildMode === mode}
                        onClick={() => setBuildMode(mode)}
                        className={cn(
                          'h-6 cursor-pointer rounded-[5px] px-2 transition-colors motion-reduce:transition-none',
                          buildMode === mode ? 'bg-raised font-medium text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {mode === 'live' ? 'All browsers' : 'Sample fixtures'}
                      </button>
                    ))}
                  </div>
                </div>
                <HighlightedShell code={cmd} className="border bg-surface/75 text-[11px]" />
              </div>

              <div className="flex flex-1 flex-col justify-center gap-2 px-5 py-4 text-xs leading-relaxed text-muted-foreground">
                <p className="m-0">
                  Outputs ready-to-load folders and zips under <code className="rounded-[5px] border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-foreground">{buildMode === 'live' ? '.output/' : '.output-fixtures/chrome-mv3'}</code> for Chrome, Firefox, Edge, and Safari.
                </p>
              </div>
            </div>
          )}

          <div className="mt-auto flex items-center justify-between border-t bg-surface/45 px-5 py-2.5 text-xs text-muted-foreground">
            <span>Chrome · Firefox · Edge · Safari</span>
            <span className="font-medium text-foreground">Windows, macOS &amp; Linux</span>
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
                      <MiniIcon d={row.icon} />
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
