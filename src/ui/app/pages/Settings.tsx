// Settings view — wind-down cutoff, session gap, opt-in Reel Mirror controls, theme, and local JSON exports.

import { useState, type ReactNode } from 'react';

import { readActivity, readAllVisits } from '#activity';
import { AIRLOCK_MINUTES, WIND_DOWN_MINUTES, type AirlockMinutes, type MirrorConfig, type WindDownMinutes } from '../../../shared/mirror';
import { addDays, localDateKey } from '../../../shared/time';
import { copy } from '../../copy';
import { buildRollupsExport, buildVisitsExport, downloadExport, exportFilename, localTimeZone } from '../../exportJson';
import { formatMinutes } from '../../format';
import { cn } from '../../lib/cn';
import { Notice } from '../../Notice';
import { OPEN_ON, SESSION_GAPS_MS, type OpenOn, type SessionGapMs, type Settings } from '../../settings';
import { THEME_PREFERENCES } from '../../theme';
import { useTheme } from '../../ThemeSwitch';

interface SettingsPageProps {
  settings: Settings;
  mirror: MirrorConfig;
  visitCount: number;
  recordedDays: number;
  today: string;
  onSettings: (patch: Partial<Settings>) => void;
  onMirror: (patch: Partial<MirrorConfig>) => void;
}

function Row({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-3 border-t py-5 md:grid-cols-[200px_minmax(0,1fr)_auto] md:items-center md:gap-8">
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

export function SettingsPage({ settings, mirror, visitCount, recordedDays, today, onSettings, onMirror }: SettingsPageProps) {
  const [theme, setTheme] = useTheme();
  const [busy, setBusy] = useState(false);
  const [exportError, setExportError] = useState<string | undefined>(undefined);
  const [lastKind, setLastKind] = useState<'rollups' | 'visits' | undefined>(undefined);

  const exportRollups = async () => {
    setBusy(true);
    setExportError(undefined);
    setLastKind('rollups');
    try {
      const range = { fromDate: addDays(today, -29), toDate: today };
      const activity = await readActivity(range);
      downloadExport(buildRollupsExport(activity.days, range, Date.now(), localTimeZone()), exportFilename('rollups', today));
    } catch (cause: unknown) {
      setExportError(cause instanceof Error ? cause.message : copy.exportFailed);
    } finally {
      setBusy(false);
    }
  };

  const exportVisits = async () => {
    setBusy(true);
    setExportError(undefined);
    setLastKind('visits');
    try {
      downloadExport(buildVisitsExport(await readAllVisits(), Date.now(), localTimeZone()), exportFilename('visits', localDateKey(Date.now())));
    } catch (cause: unknown) {
      setExportError(cause instanceof Error ? cause.message : copy.exportFailed);
    } finally {
      setBusy(false);
    }
  };

  const chooseWindDown = (minutes: WindDownMinutes) => {
    onSettings({ windDownMinutes: minutes });
    onMirror({ windDownMinutes: minutes });
  };

  return (
    <div className="flex max-w-[920px] flex-col">
      <Row title="Wind-down cutoff" hint="Playback past this hour marks your sleep edge in vermilion and optionally triggers the gentle airlock.">
        {WIND_DOWN_MINUTES.map((minutes) => (
          <Choice key={minutes} active={settings.windDownMinutes === minutes} label={minutes === 24 * 60 ? '00:00' : formatMinutes(minutes)} onClick={() => chooseWindDown(minutes)} />
        ))}
      </Row>

      <Row title="Sitting gap" hint="Quiet time between two reels that starts a new sitting.">
        {SESSION_GAPS_MS.map((gap) => (
          <Choice key={gap} active={settings.sessionGapMs === gap} label={GAP_LABELS[gap]} onClick={() => onSettings({ sessionGapMs: gap })} />
        ))}
      </Row>

      <Row title="Reel corner counter" hint="Opt-in monochrome counter on the reel viewer (elapsed time, reels, skips). Zero blocking; off by default.">
        <Choice active={!mirror.pill} label="Off" onClick={() => onMirror({ pill: false })} />
        <Choice active={mirror.pill} label="On" onClick={() => onMirror({ pill: true })} />
      </Row>

      <Row title="Gentle 3s airlock" hint="Opt-in calm non-blocking check-in once per sitting at your chosen length — always lets you keep watching.">
        {AIRLOCK_MINUTES.map((minutes) => (
          <Choice key={minutes} active={mirror.airlockMinutes === minutes} label={AIRLOCK_LABELS[minutes]} onClick={() => onMirror({ airlockMinutes: minutes })} />
        ))}
      </Row>

      <Row title="Airlock at wind-down" hint="Also show one quiet check-in if a sitting crosses your wind-down cutoff.">
        <Choice active={!mirror.airlockAtWindDown} label="Off" onClick={() => onMirror({ airlockAtWindDown: false })} />
        <Choice active={mirror.airlockAtWindDown} label="On" onClick={() => onMirror({ airlockAtWindDown: true })} />
      </Row>

      <Row title="Open app on" hint="Default view when opening DoomGauge from the popup.">
        {OPEN_ON.map((view) => (
          <Choice key={view} active={settings.openOn === view} label={OPEN_LABELS[view]} onClick={() => onSettings({ openOn: view })} />
        ))}
      </Row>

      <Row title="Theme" hint="Follows system preference or locks to matte soot (dark) or overcast silver (light).">
        {THEME_PREFERENCES.map((pref) => (
          <Choice key={pref} active={theme === pref} label={copy.theme[pref]} onClick={() => setTheme(pref)} />
        ))}
      </Row>

      <Row title="Local exports" hint="Plain JSON downloads saved straight to disk. Zero network requests.">
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-5">
            <button type="button" disabled={busy} onClick={() => void exportRollups()} className="cursor-pointer border-b border-foreground pb-0.5 font-mono text-xs disabled:opacity-40">
              Export 30d rollups
            </button>
            <button type="button" disabled={busy} onClick={() => void exportVisits()} className="cursor-pointer border-b border-foreground pb-0.5 font-mono text-xs disabled:opacity-40">
              Export all visits
            </button>
          </div>
          {exportError ? (
            <Notice kind="error" title={copy.exportFailed} detail={exportError} onRetry={() => void (lastKind === 'rollups' ? exportRollups() : exportVisits())} />
          ) : null}
        </div>
      </Row>

      <Row title="Local store" hint={`${visitCount} visits loaded across ${recordedDays} recorded days. Raw visits stay in this browser forever.`}>
        <span className="font-mono text-xs text-muted-foreground">doomgauge-v2</span>
      </Row>
    </div>
  );
}
