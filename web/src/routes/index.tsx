import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import { ArchitectureSpecimen } from '../components/ArchitectureSpecimen';
import { InstallStrip } from '../components/InstallStrip';
import { MirrorLab } from '../components/MirrorLab';
import { ProductProof } from '../components/ProductProof';
import { WeightHero } from '../components/WeightHero';
import { BrandMark, IconArrowUpRight, IconMoon, IconQuiet, IconSun } from '../components/icons';
import { cn } from '../lib/cn';

const THEME_STORAGE = 'doomgauge.web.theme';
const QUIET_STORAGE = 'doomgauge.web.quiet';

export const Route = createFileRoute('/')({
  component: LandingPage,
});

function LandingPage() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [quietMode, setQuietMode] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const attrTheme = document.documentElement.getAttribute('data-theme');
    if (attrTheme === 'dark' || attrTheme === 'light') {
      setTheme(attrTheme);
    } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      setTheme('dark');
    }
    if (document.documentElement.getAttribute('data-quiet') === 'true') {
      setQuietMode(true);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE, theme);
    } catch {
      // Ignore private-mode storage errors.
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#131519' : '#f2f4f7');
  }, [theme, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    if (quietMode) document.documentElement.setAttribute('data-quiet', 'true');
    else document.documentElement.removeAttribute('data-quiet');
    try {
      localStorage.setItem(QUIET_STORAGE, quietMode ? '1' : '0');
    } catch {
      // Ignore private-mode storage errors.
    }
  }, [quietMode, hydrated]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[8px] focus:bg-foreground focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-background"
      >
        Skip to content
      </a>

      <div className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md">
        <header className="mx-auto grid w-full max-w-[1120px] grid-cols-[1fr_auto] items-center gap-4 px-6 py-3.5 sm:grid-cols-[1fr_auto_1fr] sm:px-8">
          <a href="#canvas" className="inline-flex h-8 items-center gap-2.5 justify-self-start text-[15px] font-semibold tracking-tight text-foreground no-underline">
            <BrandMark className="shrink-0" />
            <span>DoomGauge</span>
          </a>

          <nav className="hidden items-center gap-6 text-sm text-muted-foreground sm:flex" aria-label="Primary">
            <a href="#canvas" className="inline-flex h-8 items-center no-underline transition-colors hover:text-foreground motion-reduce:transition-none">Canvas</a>
            <a href="#surfaces" className="inline-flex h-8 items-center no-underline transition-colors hover:text-foreground motion-reduce:transition-none">App</a>
            <a href="#mirror" className="inline-flex h-8 items-center no-underline transition-colors hover:text-foreground motion-reduce:transition-none">Cues</a>
            <a href="#architecture" className="inline-flex h-8 items-center no-underline transition-colors hover:text-foreground motion-reduce:transition-none">Privacy</a>
            <a href="#install" className="inline-flex h-8 items-center no-underline transition-colors hover:text-foreground motion-reduce:transition-none">Install</a>
          </nav>

          <div className="flex items-center justify-self-end gap-2 text-xs text-muted-foreground">
            <button
              type="button"
              onClick={() => setQuietMode((v) => !v)}
              aria-pressed={quietMode}
              aria-label="Toggle Quiet mode (low contrast)"
              className={cn(
                'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 transition-[background-color,color,opacity,transform] active:scale-[0.98] motion-reduce:transition-none',
                quietMode
                  ? 'border-foreground bg-foreground font-medium text-background hover:opacity-90'
                  : 'border-border bg-raised hover:text-foreground',
              )}
            >
              <IconQuiet className="shrink-0" />
              <span>Quiet mode</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-raised px-3 transition-[background-color,color,transform] hover:text-foreground active:scale-[0.98] motion-reduce:transition-none"
            >
              {theme === 'dark' ? <IconSun className="shrink-0" /> : <IconMoon className="shrink-0" />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <a
              href="https://github.com/OussemaJaouadi/DoomGauge"
              target="_blank"
              rel="noopener noreferrer"
              className="group hidden h-8 items-center gap-1 pl-1 font-medium text-foreground no-underline transition-opacity hover:opacity-80 motion-reduce:transition-none sm:inline-flex"
            >
              <span>GitHub</span>
              <IconArrowUpRight className="shrink-0 text-muted-foreground transition-transform duration-150 group-hover:-translate-y-px group-hover:translate-x-px motion-reduce:transition-none" />
            </a>
          </div>
        </header>
      </div>

      <main id="main-content">
        {/* PatternCraft subtle architectural dot backdrop fading cleanly under the hero */}
        <div className="relative overflow-x-clip">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-60"
            style={{
              backgroundImage: 'radial-gradient(color-mix(in srgb, var(--text) 16%, transparent) 1px, transparent 1px)',
              backgroundSize: '20px 20px',
              maskImage: 'linear-gradient(to bottom, black 10%, transparent 92%)',
              WebkitMaskImage: 'linear-gradient(to bottom, black 10%, transparent 92%)',
            }}
          />
          <div className="relative mx-auto flex w-full max-w-[1120px] flex-col px-6 sm:px-8">
            <WeightHero quietMode={quietMode} />
          </div>
        </div>

        <ProductProof theme={theme} />

        <div className="mx-auto flex w-full max-w-[1120px] flex-col px-6 sm:px-8">
          <MirrorLab />
        </div>

        <ArchitectureSpecimen />

        <div className="mx-auto flex w-full max-w-[1120px] flex-col px-6 sm:px-8">
          <InstallStrip />
        </div>
      </main>

      <div className="mx-auto flex w-full max-w-[1120px] flex-col px-6 sm:px-8">
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t py-8 text-xs text-muted-foreground">
          <span>
            Built by{' '}
            <a
              href="https://oussemajaouadi.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground underline underline-offset-4 transition-opacity hover:opacity-80 motion-reduce:transition-none"
            >
              Oussema Jaouadi
            </a>
          </span>
          <span>Local-only MV3 extension · Chrome, Firefox, Edge &amp; Safari · 0BSD</span>
        </footer>
      </div>
    </div>
  );
}
