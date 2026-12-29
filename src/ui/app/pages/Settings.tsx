// Settings view — single-source DSPS wind-down & sitting gap, Doorway/Counter/Edge Reel Mirror,
// Safe Exit Ramp, opt-in quiet toolbar cue, Living Ruler, theme, and local backup/import rows.

import type { ReactNode } from 'react';

import type { StoreStats, UptimeWindow } from '../../../shared/messages';
import {
  AIRLOCK_MINUTES,
  EXIT_MODES,
  MIRROR_MODES,
  SESSION_GAPS_MS,
  WIND_DOWN_MINUTES,
  formatWindDownLabel,
  type AirlockMinutes,
  type DayMarkers,
  type ExitMode,
  type MirrorConfig,
  type MirrorMode,
  type SessionGapMs,
} from '../../../shared/mirror';
import type { Visit } from '../../../shared/visit';
import { copy } from '../../copy';
import { formatDuration } from '../../format';
import { cn } from '../../lib/cn';
import { OPEN_ON, type OpenOn, type Settings } from '../../settings';
import { THEME_PREFERENCES } from '../../theme';
import { useTheme } from '../../ThemeSwitch';
import { SettingsDataRows } from './SettingsDataRows';

interface SettingsPageProps {
  settings: Settings;
  mirror: MirrorConfig;
  visits: Visit[];
  uptime: UptimeWindow[];
  markers: DayMarkers;
  stats?: StoreStats;
  personalPullMs?: number;
  today: string;
  onSettings: (patch: Partial<Settings>) => void;
  onMirror: (patch: Partial<MirrorConfig>) => void;
  onImported: () => void;
  onRefreshStats: () => void;
}

function Row({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-3 border-t py-5 md:grid-cols-[190px_minmax(0,1fr)_auto] md:items-center md:gap-8">
      <span className="text-sm font-medium">{title}</span>
      <span className="text-xs leading-relaxed text-muted-foreground">{hint}</span>
      <div className="flex flex-wrap items-center gap-4">{children}</div>
    </div>
  );
}

function Choice({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'cursor-pointer border-b-2 pb-0.5 font-mono text-xs transition-colors motion-reduce:transition-none',
        active ? 'border-foreground font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
      )}
    >
      {label}
    </button>
  );
}

const GAP_LABELS: Record<SessionGapMs, string> = { 60_000: '1 min', 180_000: '3 min', 300_000: '5 min' };
const OPEN_LABELS: Record<OpenOn, string> = { today: 'Today', sittings: 'Sittings', trends: 'Trends' };
const AIRLOCK_LABELS: Record<AirlockMinutes, string> = { 0: 'Off', 15: '15m', 20: '20m', 30: '30m' };
const MIRROR_LABELS: Record<MirrorMode, string> = { off: 'Off', doorway: 'Doorway pulse', counter: 'Counter', edge: 'Edge breath' };
const EXIT_LABELS: Record<ExitMode, string> = { 'previous-tab': 'Previous tab', 'close-tab': 'Close tab', blank: 'Blank page' };

export function SettingsPage({
  settings,
  mirror,
  visits,
  uptime,
  markers,
  stats,
  personalPullMs,
  today,
  onSettings,
  onMirror,
  onImported,
  onRefreshStats,
}: SettingsPageProps) {
  const [theme, setTheme] = useTheme();

  return (
    <div className="flex max-w-[960px] flex-col">
      <Row title="Wind-down cutoff" hint="Playback past this hour marks your sleep edge. Set Off or up to 04:00 for late schedules.">
        {WIND_DOWN_MINUTES.map((minutes) => (
          <Choice key={minutes} active={mirror.windDownMinutes === minutes} label={formatWindDownLabel(minutes)} onClick={() => onMirror({ windDownMinutes: minutes })} />
        ))}
      </Row>

      <Row title="Sitting gap" hint="Quiet gap that starts a new sitting (shared between Weight Canvas and live Mirror).">
        {SESSION_GAPS_MS.map((gap) => (
          <Choice key={gap} active={mirror.sessionGapMs === gap} label={GAP_LABELS[gap]} onClick={() => onMirror({ sessionGapMs: gap })} />
        ))}
      </Row>

      <Row title="Pull ruler" hint={personalPullMs ? `Fixed 15m or your own rolling p75 sitting (${formatDuration(personalPullMs)}).` : 'Fixed 15m (personal p75 unlocks after 10 sittings).'}>
        <Choice active={!settings.personalRuler} label="Fixed 15m" onClick={() => onSettings({ personalRuler: false })} />
        <Choice active={settings.personalRuler} label={personalPullMs ? `Personal (${formatDuration(personalPullMs)})` : 'Personal p75'} onClick={() => onSettings({ personalRuler: true })} />
      </Row>

      <Row title="In-page Reel Mirror" hint="Opt-in awareness on reel routes: Doorway pulses 2.8s only on fast-skip streaks, app hops, or quick rebounds.">
        {MIRROR_MODES.map((mode) => (
          <Choice key={mode} active={mirror.mode === mode} label={MIRROR_LABELS[mode]} onClick={() => onMirror({ mode })} />
        ))}
      </Row>

      <Row title="Gentle 3s airlock" hint="Calm 3-second landing beat with clock time and skip facts (re-arms every +20m; Esc dismisses immediately).">
        {AIRLOCK_MINUTES.map((minutes) => (
          <Choice key={minutes} active={mirror.airlockMinutes === minutes} label={AIRLOCK_LABELS[minutes]} onClick={() => onMirror({ airlockMinutes: minutes })} />
        ))}
      </Row>

      <Row title="Airlock at wind-down" hint="Also show one calm check-in after 3m of playback past your wind-down cutoff.">
        <Choice active={!mirror.airlockAtWindDown} label="Off" onClick={() => onMirror({ airlockAtWindDown: false })} />
        <Choice active={mirror.airlockAtWindDown} label="On" onClick={() => onMirror({ airlockAtWindDown: true })} />
      </Row>

      <Row title="Safe exit ramp" hint="Where 'Step out' takes you — never back to the algorithmic home feed.">
        {EXIT_MODES.map((mode) => (
          <Choice key={mode} active={mirror.exitMode === mode} label={EXIT_LABELS[mode]} onClick={() => onMirror({ exitMode: mode })} />
        ))}
      </Row>

      <Row title="Quiet toolbar cue" hint="Opt-in hover tooltip with today's total and a monochrome dot while actively watching.">
        <Choice active={!mirror.toolbarCue} label="Off" onClick={() => onMirror({ toolbarCue: false })} />
        <Choice active={mirror.toolbarCue} label="On" onClick={() => onMirror({ toolbarCue: true })} />
      </Row>

      <Row title="Open app on &amp; theme" hint="Default page, light/dark surface, and Quiet mode (shortcut Q) for low-contrast headache days.">
        {OPEN_ON.map((view) => (
          <Choice key={view} active={settings.openOn === view} label={OPEN_LABELS[view]} onClick={() => onSettings({ openOn: view })} />
        ))}
        <span className="text-border">|</span>
        {THEME_PREFERENCES.map((pref) => (
          <Choice key={pref} active={theme === pref} label={copy.theme[pref]} onClick={() => setTheme(pref)} />
        ))}
      </Row>

      <SettingsDataRows
        mirror={mirror}
        visits={visits}
        uptime={uptime}
        markers={markers}
        stats={stats}
        today={today}
        onImported={onImported}
        onRefreshStats={onRefreshStats}
      />
    </div>
  );
}
