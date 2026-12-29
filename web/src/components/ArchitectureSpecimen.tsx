// Privacy & Design Guarantees — syntax-highlighted manifest.json enforced by Chrome itself,
// paired with 4 directly readable principles (no hidden click-wall accordions, no fake stat boxes, no repo file links).

import { HighlightedManifest } from './codeTokens';
import { IconShieldCheck } from './icons';

const PRINCIPLES = [
  {
    title: 'Observation without blockers, streaks, or scores',
    body: 'Hard blockers invite workarounds and streaks punish one low-energy day. DoomGauge shows sitting weight, fast-skip streaks, and rebounds without judging you.',
  },
  {
    title: 'Chrome enforces the permission boundary',
    body: 'Only the alarms permission is declared. Chrome itself prevents the extension from reading your browsing history, other tabs, URLs, or page titles.',
  },
  {
    title: 'Accurate across laptop sleep and jitter',
    body: 'Playback is measured on a monotonic clock in discrete spans. Sleeping your laptop or switching windows pauses immediately instead of inflating hours.',
  },
  {
    title: 'Everything stays inside local IndexedDB',
    body: 'Zero accounts, zero telemetry, zero remote requests. Fonts ship inside the bundle so the app works completely offline.',
  },
] as const;

export function ArchitectureSpecimen() {
  return (
    <section id="architecture" className="border-y bg-surface/55 py-20">
      <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-10 px-6 sm:px-8">
        <div className="flex flex-col gap-2.5">
          <h2 className="m-0 text-balance text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[42px]">
            Minimal trust, enforced by Chrome.
          </h2>
          <p className="m-0 max-w-[58ch] text-pretty text-base leading-relaxed text-muted-foreground">
            Don’t take a privacy badge on faith. The extension manifest declares one permission and three reel hosts, and nothing else can run.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:items-start lg:gap-12">
          {/* Left: Syntax-Highlighted Manifest (no fake stat boxes below it) */}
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
                1 permission
              </span>
            </div>

            <HighlightedManifest />

            <p className="m-0 text-xs leading-relaxed text-muted-foreground">
              Absent from this manifest: <code className="font-mono text-foreground">tabs</code>, <code className="font-mono text-foreground">history</code>, <code className="font-mono text-foreground">cookies</code>, and external fetch hosts.
            </p>
          </div>

          {/* Right: Directly Readable 4-Point Principles (no collapsed click-wall, no repo path links) */}
          <ol className="m-0 grid list-none grid-cols-1 gap-6 p-0 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-8">
            {PRINCIPLES.map((item, idx) => (
              <li key={item.title} className="flex flex-col gap-2 border-t pt-4">
                <span className="font-mono text-xs text-muted-foreground">0{idx + 1}</span>
                <h3 className="m-0 text-[16px] font-semibold leading-snug text-foreground">
                  {item.title}
                </h3>
                <p className="m-0 text-pretty text-sm leading-relaxed text-muted-foreground">
                  {item.body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
