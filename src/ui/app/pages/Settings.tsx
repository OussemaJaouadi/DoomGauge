// Settings: the rules behind the numbers, exports, data facts, keys.

import { useState, type ReactNode } from 'react';

import { readActivity, readAllVisits } from '#activity';
import { localDateKey } from '../../../shared/time';
import { Button } from '../../components/button';
import { ToggleGroup, ToggleGroupItem } from '../../components/toggle-group';
import { copy } from '../../copy';
import { buildRollupsExport, buildVisitsExport, downloadExport, exportFilename, localTimeZone } from '../../exportJson';
import { Notice } from '../../Notice';
import { MAX_NAME_LENGTH, NIGHT_WINDOWS, OPEN_ON, SESSION_GAPS_MS, type Settings } from '../../settings';
import { ThemeSwitch } from '../../ThemeSwitch';
import type { PageProps } from '../router';

function Row({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-3 border-t py-4 md:grid-cols-[200px_minmax(0,1fr)_auto] md:items-center md:gap-6">
      <span className="text-sm">{title}</span>
      <span className="text-xs leading-relaxed text-muted-foreground">{hint}</span>
      <span>{children}</span>
    </div>
  );
}

export function SettingsPage({ model, settings, onSettings }: PageProps & { onSettings: (next: Partial<Settings>) => void }) {
  const text = copy.app.settings;
  const [busy, setBusy] = useState(false);
  const [exportError, setExportError] = useState<string | undefined>(undefined);
  const [lastExport, setLastExport] = useState<'rollups' | 'visits' | undefined>(undefined);
  const exportRange = async () => {
    setBusy(true);
    setExportError(undefined);
    setLastExport('rollups');
    try {
      const activity = await readActivity(model.range);
      downloadExport(buildRollupsExport(activity.days, model.range, Date.now(), localTimeZone()), exportFilename('rollups', localDateKey(Date.now())));
    } catch (cause: unknown) {
      setExportError(cause instanceof Error ? cause.message : copy.exportFailed);
    } finally {
      setBusy(false);
    }
  };
  const exportVisits = async () => {
    setBusy(true);
    setExportError(undefined);
    setLastExport('visits');
    try {
      downloadExport(buildVisitsExport(await readAllVisits(), Date.now(), localTimeZone()), exportFilename('visits', localDateKey(Date.now())));
    } catch (cause: unknown) {
      setExportError(cause instanceof Error ? cause.message : copy.exportFailed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex max-w-[900px] flex-col">
      <Row title={text.sessionGap} hint={text.sessionGapHint}>
        <ToggleGroup type="single" value={String(settings.sessionGapMs)} onValueChange={(next) => { if (next) onSettings({ sessionGapMs: Number(next) as Settings['sessionGapMs'] }); }} aria-label={text.sessionGap}>
          {SESSION_GAPS_MS.map((gap) => <ToggleGroupItem key={gap} value={String(gap)}>{text.gaps[gap]}</ToggleGroupItem>)}
        </ToggleGroup>
      </Row>
      <Row title={text.nightWindow} hint={text.nightWindowHint}>
        <ToggleGroup type="single" value={settings.nightWindow} onValueChange={(next) => { if (next) onSettings({ nightWindow: next as Settings['nightWindow'] }); }} aria-label={text.nightWindow}>
          {NIGHT_WINDOWS.map((window) => <ToggleGroupItem key={window} value={window}>{text.windows[window]}</ToggleGroupItem>)}
        </ToggleGroup>
      </Row>
      <Row title={text.openOn} hint={text.openOnHint}>
        <ToggleGroup type="single" value={settings.openOn} onValueChange={(next) => { if (next) onSettings({ openOn: next as Settings['openOn'] }); }} aria-label={text.openOn}>
          {OPEN_ON.map((page) => <ToggleGroupItem key={page} value={page}>{copy.app.nav[page]}</ToggleGroupItem>)}
        </ToggleGroup>
      </Row>
      <Row title={text.theme}><ThemeSwitch /></Row>
      <Row title={text.name} hint={text.nameHint}>
        <input
          type="text"
          className="h-8 w-56 rounded-md border bg-card px-2.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          defaultValue={settings.displayName}
          maxLength={MAX_NAME_LENGTH}
          aria-label={text.name}
          onBlur={(event) => onSettings({ displayName: event.target.value.trim() || 'You' })}
          onKeyDown={(event) => { if (event.key === 'Enter') (event.target as HTMLInputElement).blur(); }}
        />
      </Row>
      <Row title={text.exports} hint={text.exportsHint}>
        <div className="flex flex-col items-end gap-2">
          <span className="inline-flex gap-2">
            <Button size="sm" disabled={busy} onClick={() => void exportRange()}>{copy.exportRollups}</Button>
            <Button size="sm" disabled={busy} onClick={() => void exportVisits()}>{copy.exportVisits}</Button>
          </span>
          {exportError ? <Notice kind="error" title={copy.exportFailed} detail={exportError} onRetry={() => void (lastExport === 'rollups' ? exportRange() : exportVisits())} /> : null}
        </div>
      </Row>
      <Row title={text.data} hint={text.dataHint(model.history.length, model.weeks.recorded)}><span className="font-mono text-xs text-muted-foreground">doomgauge-v2</span></Row>
      <Row title={text.keys}>
        <span className="flex flex-col gap-1 font-mono text-xs">{copy.app.keysList.map(([a, b, what]) => <span key={what}><span className="text-foreground">{a}{b ? ` ${b}` : ''}</span> <span className="text-muted-foreground">{what}</span></span>)}</span>
      </Row>
    </div>
  );
}
