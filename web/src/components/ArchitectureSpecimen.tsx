// Matched-height trust & systems engineering proof:
// Left: verbatim built manifest.json with interactive permission audit highlights.
// Right: interactive 4-stop Sleep-Safe Monotonic Span Debugger + live StoredVisit JSON diff.

import { useState } from 'react';

import { REAL_MANIFEST_JSON } from '../data/specimen';
import { cn } from '../lib/cn';
import { HighlightedJson } from './codeTokens';
import { SliderDetents, type DetentOption } from './craft';
import { IconShieldCheck } from './icons';

const SLEEP_DETENTS: readonly DetentOption<number>[] = [
  { value: 0, label: '0m steady', shortLabel: '0m' },
  { value: 15, label: '15m lid shut', shortLabel: '15m' },
  { value: 42, label: '42m lid shut', shortLabel: '42m' },
  { value: 180, label: '3h overnight', shortLabel: '3h' },
];

const MANIFEST_SCOPES = [
  { id: 'permissions', label: 'alarms only', needle: '"permissions"' },
  { id: 'hosts', label: '3 reel hosts', needle: 'host_permissions' },
  { id: 'commands', label: 'Alt+Shift+D', needle: 'Alt+Shift+D' },
] as const;

function formatWall(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

function endClock(sleepMin: number): string {
  const totalMin = 22 * 60 + 43 + sleepMin;
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
}

function buildVisitJson(sleepMin: number): string {
  if (sleepMin === 0) {
    return `{
  "platform": "youtube",
  "clock": "performance.now()",
  "spans": [[0, 180000]],
  "wallMs": 180000,
  "activeMs": 180000
}`;
  }
  const span2Start = 100_000 + sleepMin * 60_000;
  const span2End = span2Start + 80_000;
  return `{
  "platform": "youtube",
  "clock": "performance.now()",
  "spans": [[0, 100000], [${span2Start}, ${span2End}]],
  "wallMs": ${span2End},
  "activeMs": 180000
}`;
}

export function ArchitectureSpecimen() {
  const [sleepMin, setSleepMin] = useState<number>(42);
  const [scopeId, setScopeId] = useState<(typeof MANIFEST_SCOPES)[number]['id']>('permissions');
  const activeScope = MANIFEST_SCOPES.find((s) => s.id === scopeId) ?? MANIFEST_SCOPES[0];
  const wallSec = 180 + sleepMin * 60;

  return (
    <section id="architecture" className="border-y bg-surface/55 py-16 sm:py-20">
      <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-7 px-6 sm:px-8">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="m-0 text-balance text-[32px] font-semibold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[40px]">
            How tracking stays accurate.
          </h2>
          <span className="text-xs text-muted-foreground">
            No network requests · sleep-safe timer
          </span>
        </div>

        {/* Matched-height 2-column grid from md (768px) upward so split-screen stays balanced */}
        <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2">
          {/* Left: Verbatim built manifest.json with interactive scope inspector */}
          <div className="flex flex-col rounded-[16px] border bg-surface/80 p-1.5" style={{ boxShadow: 'var(--shadow-card)' }}>
            <div className="flex flex-1 flex-col overflow-hidden rounded-[12px] border bg-raised">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-surface/55 px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <IconShieldCheck className="shrink-0 text-pull-watched" />
                  <span className="font-mono">manifest.json</span>
                </div>
                <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Inspect manifest scope">
                  {MANIFEST_SCOPES.map((scope) => (
                    <button
                      key={scope.id}
                      type="button"
                      onClick={() => setScopeId(scope.id)}
                      aria-pressed={scopeId === scope.id}
                      className={cn(
                        'h-6 cursor-pointer rounded-[5px] border px-2 font-mono text-[10px] transition-colors motion-reduce:transition-none',
                        scopeId === scope.id
                          ? 'border-foreground bg-foreground font-medium text-background'
                          : 'border-border bg-raised text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {scope.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 p-4">
                <HighlightedJson
                  code={REAL_MANIFEST_JSON}
                  highlightSubstring={activeScope.needle}
                  showLineNumbers
                  className="h-full max-h-[380px]"
                />
              </div>

              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t bg-surface/45 px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                <span>Blocked: tabs · history · cookies</span>
                <span className="text-foreground">0 external hosts</span>
              </div>
            </div>
          </div>

          {/* Right: Interactive Sleep-Safe Monotonic Span Debugger + live StoredVisit JSON */}
          <div className="flex flex-col rounded-[16px] border bg-surface/80 p-1.5" style={{ boxShadow: 'var(--shadow-card)' }}>
            <div className="flex flex-1 flex-col overflow-hidden rounded-[12px] border bg-raised">
              <div className="flex items-center justify-between gap-2 border-b bg-surface/55 px-4 py-3">
                <span className="text-xs font-semibold text-foreground">Sleep-safe timer</span>
                <span className="rounded-[5px] border border-pull-watched/30 bg-pull-watched/10 px-2 py-0.5 text-[11px] font-medium text-pull-watched">
                  only counts active play
                </span>
              </div>

              <div className="flex flex-1 flex-col gap-4 p-4">
                <SliderDetents
                  label="Simulate laptop sleep mid-reel"
                  options={SLEEP_DETENTS}
                  value={sleepMin}
                  onChange={setSleepMin}
                />

                <div className="flex flex-col gap-2 rounded-[10px] border bg-surface/65 p-3.5">
                  <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
                    <span>22:40:00</span>
                    <span>{sleepMin > 0 ? `lid closed ${sleepMin >= 60 ? `${sleepMin / 60}h` : `${sleepMin}m`}` : 'unbroken foreground'}</span>
                    <span>{endClock(sleepMin)}</span>
                  </div>

                  {sleepMin > 0 ? (
                    <div className="flex h-8 w-full items-stretch gap-1 overflow-hidden rounded-[5px]">
                      <span className="flex shrink-0 items-center justify-center whitespace-nowrap bg-pull-watched px-2 font-mono text-[11px] font-medium text-white" style={{ width: '24%' }}>
                        1m 40s
                      </span>
                      <span className="flex flex-1 items-center justify-center whitespace-nowrap border border-dashed border-bedtime/60 bg-bedtime/10 px-1 font-mono text-[11px] text-bedtime">
                        +0ms (new span)
                      </span>
                      <span className="flex shrink-0 items-center justify-center whitespace-nowrap bg-pull-watched px-2 font-mono text-[11px] font-medium text-white" style={{ width: '22%' }}>
                        1m 20s
                      </span>
                    </div>
                  ) : (
                    <div className="flex h-8 w-full items-stretch overflow-hidden rounded-[5px]">
                      <span className="flex w-full items-center justify-center bg-pull-watched font-mono text-[11px] font-medium text-white">
                        single monotonic span · 3m 00s
                      </span>
                    </div>
                  )}
                </div>

                <HighlightedJson
                  code={buildVisitJson(sleepMin)}
                  highlightSubstring='"activeMs"'
                  showLineNumbers
                  className="max-h-[210px] flex-1"
                />
              </div>

              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t bg-surface/45 px-4 py-2.5 font-mono text-[11px]">
                <span className="text-muted-foreground">
                  Wall: <strong className="text-foreground">{formatWall(wallSec)}</strong>
                </span>
                <span className="text-muted-foreground">
                  Saved activeMs: <strong className="text-pull-watched">3m 00s</strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
