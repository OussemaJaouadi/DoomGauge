// Settings view — icon-anchored groups with native controls matched to each setting type:
// sleep-edge WindDownDial, visual MirrorModeCards, cohesive 3s Airlock card, Switches, and SegmentedControls.

import type { ReactNode } from 'react';

import type { StoreStats, UptimeWindow } from '../../../shared/messages';
import { AIRLOCK_MINUTES, EXIT_MODES, SESSION_GAPS_MS, type AirlockMinutes, type DayMarkers, type ExitMode, type MirrorConfig, type SessionGapMs } from '../../../shared/mirror';
import type { Visit } from '../../../shared/visit';
import { copy } from '../../copy';
import { formatDuration } from '../../format';
import { cn } from '../../lib/cn';
import { OPEN_ON, type OpenOn, type Settings } from '../../settings';
import { THEME_PREFERENCES, type ThemePreference } from '../../theme';
import { useTheme } from '../../ThemeSwitch';
import { MirrorModeCards, PlatformToggles, SegmentedControl, Switch, WindDownDial, type SegmentOption } from './SettingsControls';
import { SettingsDataRows } from './SettingsDataRows';
import { IconBell, IconContrast, IconEye, IconHome, IconMonitor, IconMoon, IconPause, IconRuler, IconSun, IconTimer } from './SettingsIcons';

interface SettingsPageProps {
  settings: Settings;
  mirror: MirrorConfig;
  visits: Visit[];
  uptime: UptimeWindow[];
  markers: DayMarkers;
  stats?: StoreStats;
  personalPullMs?: number;
  pullThresholdMs: number;
  survivalKneeMin?: number;
  medianLastMin?: number;
  today: string;
  onSettings: (patch: Partial<Settings>) => void;
  onMirror: (patch: Partial<MirrorConfig>) => void;
  onImported: () => void;
  onRefreshStats: () => void;
}

function Group({ title, code, children }: { title: string; code: string; children: ReactNode }) {
  return (
    <section className="rounded-[14px] border bg-accent/35 p-1.5">
      <div className="flex items-center justify-between px-3 pb-2 pt-1 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
        <h2 className="m-0 text-[11px] font-medium">{title}</h2>
        <span>{code}</span>
      </div>
      <div className="divide-y overflow-hidden rounded-[10px] border bg-background">{children}</div>
    </section>
  );
}

function IconWell({ children }: { children: ReactNode }) {
  return (
    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border bg-accent/55 text-foreground">
      {children}
    </span>
  );
}

function Row({ icon, title, hint, meta, children }: { icon: ReactNode; title: string; hint?: string; meta?: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-4 px-5 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-10">
      <div className="flex items-start gap-3.5">
        <IconWell>{icon}</IconWell>
        <div className="flex flex-col gap-0.5">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="text-sm font-medium text-foreground">{title}</span>
            {meta ? <span className="text-xs tabular-nums text-muted-foreground">{meta}</span> : null}
          </div>
          {hint ? <span className="max-w-[500px] text-xs leading-relaxed text-muted-foreground">{hint}</span> : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center md:justify-end">{children}</div>
    </div>
  );
}

const GAP_OPTIONS: SegmentOption<SessionGapMs>[] = SESSION_GAPS_MS.map((v) => ({ value: v, label: `${v / 60_000}m` }));
const AIRLOCK_OPTIONS: SegmentOption<AirlockMinutes>[] = AIRLOCK_MINUTES.map((v) => ({ value: v, label: v === 0 ? 'Off' : `${v}m` }));
const EXIT_OPTIONS: SegmentOption<ExitMode>[] = EXIT_MODES.map((v) => ({
  value: v,
  label: v === 'previous-tab' ? 'Previous tab' : v === 'close-tab' ? 'Close tab' : 'Blank page',
}));
const OPEN_OPTIONS: SegmentOption<OpenOn>[] = OPEN_ON.map((v) => ({
  value: v,
  label: v === 'today' ? 'Today' : v === 'sittings' ? 'Sittings' : 'Patterns',
}));
const THEME_ICONS: Record<ThemePreference, ReactNode> = { system: <IconMonitor />, light: <IconSun />, dark: <IconMoon /> };
const THEME_OPTIONS: SegmentOption<ThemePreference>[] = THEME_PREFERENCES.map((v) => ({
  value: v,
  label: copy.theme[v],
  icon: THEME_ICONS[v],
}));

export function SettingsPage(props: SettingsPageProps) {
  const { settings, mirror, personalPullMs, survivalKneeMin, medianLastMin, onSettings, onMirror } = props;
  const [theme, setTheme] = useTheme();
  const airlockEnabled = mirror.airlockMinutes > 0 || mirror.airlockAtWindDown;

  return (
    <div className="flex flex-col gap-8">
      <h1 className="sr-only">Settings</h1>
      <Group title="Tracking & calibration" code="01">
        <Row icon={<IconEye />} title="Tracked platforms" hint="Only checked platforms are recorded. Past history stays intact.">
          <PlatformToggles value={mirror.platforms} onChange={(platforms) => onMirror({ platforms })} />
        </Row>
        <Row icon={<IconMoon />} title="Wind-down cutoff" hint="Marks reels played past this hour. Red tick is your typical last reel.">
          <WindDownDial value={mirror.windDownMinutes} medianLastMin={medianLastMin} onChange={(windDownMinutes) => onMirror({ windDownMinutes })} />
        </Row>

        <Row icon={<IconTimer />} title="Sitting gap" hint="Gap before a new sitting starts.">
          <SegmentedControl ariaLabel="Sitting gap" options={GAP_OPTIONS} value={mirror.sessionGapMs} onChange={(sessionGapMs) => onMirror({ sessionGapMs })} />
        </Row>

        <Row
          icon={<IconRuler />}
          title="Long sitting threshold"
          meta={personalPullMs ? `75th %ile: ${formatDuration(personalPullMs)}` : 'unlocks at 10 sittings'}
        >
          <SegmentedControl
            ariaLabel="Long sitting threshold"
            options={[
              { value: 'fixed', label: 'Fixed 15m' },
              { value: 'personal', label: personalPullMs ? `Personal (${formatDuration(personalPullMs)})` : 'Personal', disabled: !personalPullMs },
            ]}
            value={settings.personalRuler && personalPullMs ? 'personal' : 'fixed'}
            onChange={(v) => onSettings({ personalRuler: v === 'personal' })}
          />
        </Row>
      </Group>

      <Group title="On-page cues" code="02">
        <div className="flex flex-col gap-3.5 px-5 py-4">
          <div className="flex items-start gap-3.5">
            <IconWell><IconEye /></IconWell>
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium text-foreground">On-page cue</span>
              <span className="text-xs text-muted-foreground">Optional overlay shown while watching reels.</span>
            </div>
          </div>
          <MirrorModeCards value={mirror.mode} onChange={(mode) => onMirror({ mode })} />
        </div>

        <div className="flex flex-col gap-4 px-5 py-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-10">
            <div className="flex items-start gap-3.5">
              <IconWell><IconPause /></IconWell>
              <div className="flex flex-col gap-0.5">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <span className="text-sm font-medium text-foreground">Pause prompt</span>
                  {survivalKneeMin !== undefined ? <span className="text-xs tabular-nums text-pull-watched">typical drop-off ~{survivalKneeMin}m</span> : null}
                </div>
                <span className="max-w-[500px] text-xs text-muted-foreground">3s pause after a long sitting. Esc dismisses immediately.</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-4 md:justify-end">
              <SegmentedControl ariaLabel="Pause prompt trigger duration" options={AIRLOCK_OPTIONS} value={mirror.airlockMinutes} onChange={(airlockMinutes) => onMirror({ airlockMinutes })} />
              <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                <span>At wind-down</span>
                <Switch checked={mirror.airlockAtWindDown} label="At wind-down" onChange={(airlockAtWindDown) => onMirror({ airlockAtWindDown })} />
              </label>
            </div>
          </div>

          <div className={cn('ml-10 flex flex-wrap items-center justify-between gap-3 rounded-md border bg-accent/30 px-3.5 py-2.5 transition-opacity duration-150 motion-reduce:transition-none', !airlockEnabled && 'opacity-70')}>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-medium text-foreground">Step-out destination</span>
              <span className="text-xs text-muted-foreground">
                {airlockEnabled ? 'Where “Step out” takes you.' : 'Enable a pause prompt above to use Step out.'}
              </span>
            </div>
            <SegmentedControl ariaLabel="Step-out destination" options={EXIT_OPTIONS} value={mirror.exitMode} disabled={!airlockEnabled} onChange={(exitMode) => onMirror({ exitMode })} />
          </div>
        </div>

        <Row icon={<IconBell />} title="Toolbar icon indicator" hint="Tooltip total and active dot on the toolbar icon.">
          <Switch checked={mirror.toolbarCue} label="Toolbar icon indicator" onChange={(toolbarCue) => onMirror({ toolbarCue })} />
        </Row>
      </Group>

      <Group title="Display & local data" code="03">
        <Row icon={<IconHome />} title="Start page" hint="Opens on this page.">
          <SegmentedControl ariaLabel="Start page" options={OPEN_OPTIONS} value={settings.openOn} onChange={(openOn) => onSettings({ openOn })} />
        </Row>

        <Row icon={<IconContrast />} title="Appearance & Quiet mode" hint="Color theme and low-contrast mode (press Q).">
          <div className="flex flex-wrap items-center gap-4">
            <SegmentedControl ariaLabel="Color theme" options={THEME_OPTIONS} value={theme} onChange={setTheme} />
            <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
              <span>Quiet mode</span>
              <Switch checked={settings.quietMode} label="Quiet mode" onChange={(quietMode) => onSettings({ quietMode })} />
            </label>
          </div>
        </Row>

        <SettingsDataRows
          mirror={mirror}
          visits={props.visits}
          uptime={props.uptime}
          markers={props.markers}
          stats={props.stats}
          pullThresholdMs={props.pullThresholdMs}
          today={props.today}
          onImported={props.onImported}
          onRefreshStats={props.onRefreshStats}
        />
      </Group>
    </div>
  );
}
