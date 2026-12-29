// Local data ownership rows in Settings: JSON export/import merge, pattern-brief.md,
// `navigator.storage.persist()`, and true IndexedDB store statistics.

import { useEffect, useRef, useState } from 'react';

import { importVisits, markExported, readActivity, readAllVisits } from '#activity';
import type { ImportSummary, StoreStats, UptimeWindow } from '../../../shared/messages';
import type { DayMarkers, MirrorConfig } from '../../../shared/mirror';
import { addDays, localDateKey } from '../../../shared/time';
import type { Visit } from '../../../shared/visit';
import { copy } from '../../copy';
import { buildPatternBrief, downloadMarkdown } from '../../exportBrief';
import { buildRollupsExport, buildVisitsExport, downloadExport, exportFilename, localTimeZone } from '../../exportJson';
import { formatDayShort } from '../../format';
import { Notice } from '../../Notice';

interface SettingsDataRowsProps {
  mirror: MirrorConfig;
  visits: Visit[];
  uptime: UptimeWindow[];
  markers: DayMarkers;
  stats?: StoreStats;
  today: string;
  onImported: () => void;
  onRefreshStats: () => void;
}

const BACKUP_STALE_MS = 30 * 86_400_000;

export function SettingsDataRows({
  mirror,
  visits,
  uptime,
  markers,
  stats,
  today,
  onImported,
  onRefreshStats,
}: SettingsDataRowsProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const [importNote, setImportNote] = useState<ImportSummary | undefined>(undefined);
  const [persisted, setPersisted] = useState<boolean | undefined>(undefined);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.storage?.persisted) {
      void navigator.storage.persisted().then(setPersisted, () => undefined);
    }
  }, []);

  const requestPersist = async () => {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return;
    setPersisted(await navigator.storage.persist().catch(() => false));
  };

  const exportRollups = async () => {
    setBusy(true); setError(undefined);
    try {
      const range = { fromDate: addDays(today, -29), toDate: today };
      const activity = await readActivity(range);
      downloadExport(buildRollupsExport(activity.days, range, Date.now(), localTimeZone()), exportFilename('rollups', today));
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : copy.exportFailed);
    } finally { setBusy(false); }
  };

  const exportVisits = async () => {
    setBusy(true); setError(undefined);
    try {
      downloadExport(buildVisitsExport(await readAllVisits(), Date.now(), localTimeZone()), exportFilename('visits', localDateKey(Date.now())));
      await markExported().catch(() => undefined);
      onRefreshStats();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : copy.exportFailed);
    } finally { setBusy(false); }
  };

  const exportBrief = () => {
    downloadMarkdown(buildPatternBrief(visits, uptime, markers, today, mirror, 14), `doomgauge-brief-${today}.md`);
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true); setError(undefined); setImportNote(undefined);
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      const rows = Array.isArray(parsed)
        ? parsed
        : (typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { rows?: unknown }).rows))
          ? (parsed as { rows: unknown[] }).rows
          : undefined;
      if (!rows) throw new Error('Expected a DoomGauge visits JSON file.');
      setImportNote(await importVisits(rows));
      onImported();
      onRefreshStats();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'Import failed.');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const backupOverdue = stats && stats.totalVisits > 0
    && (stats.lastExportedAt === undefined || Date.now() - stats.lastExportedAt > BACKUP_STALE_MS);

  return (
    <>
      <div className="grid grid-cols-1 gap-3 border-t py-5 md:grid-cols-[190px_minmax(0,1fr)_auto] md:items-center md:gap-8">
        <span className="text-sm font-medium">Backup, import &amp; brief</span>
        <span className="text-xs leading-relaxed text-muted-foreground">100% local files. Import merges safely by visit ID and rebuilds rollups without duplicating.</span>
        <div className="flex flex-col items-end gap-2">
          <div className="flex flex-wrap items-center gap-5 font-mono text-xs">
            <button type="button" disabled={busy} onClick={() => void exportVisits()} className="cursor-pointer border-b border-foreground pb-0.5 disabled:opacity-40">
              Export all visits
            </button>
            <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="cursor-pointer border-b border-foreground pb-0.5 disabled:opacity-40">
              Import visits JSON
            </button>
            <button type="button" disabled={busy} onClick={exportBrief} className="cursor-pointer border-b border-transparent pb-0.5 text-muted-foreground hover:border-foreground hover:text-foreground">
              14d pattern-brief.md
            </button>
            <button type="button" disabled={busy} onClick={() => void exportRollups()} className="cursor-pointer border-b border-transparent pb-0.5 text-muted-foreground hover:border-foreground hover:text-foreground">
              30d rollups
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void handleImportFile(e.target.files?.[0])} />
          </div>
          {importNote ? (
            <span className="font-mono text-xs text-muted-foreground">
              Imported: +{importNote.added} added, {importNote.updated} updated, {importNote.skipped} skipped.
            </span>
          ) : null}
          {error ? <Notice kind="error" title={copy.exportFailed} detail={error} /> : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 border-t py-5 md:grid-cols-[190px_minmax(0,1fr)_auto] md:items-center md:gap-8">
        <span className="text-sm font-medium">Local store</span>
        <span className="text-xs leading-relaxed text-muted-foreground">
          {stats
            ? `${stats.totalVisits.toLocaleString()} raw visits across ${stats.recordedDays} days${stats.oldestDate ? ` (since ${formatDayShort(stats.oldestDate)})` : ''}.${backupOverdue ? ' Consider exporting a local backup.' : ''}`
            : 'Raw visits stay in this browser forever.'}
        </span>
        <div className="flex items-center gap-4 font-mono text-xs text-muted-foreground">
          {persisted === false ? (
            <button type="button" onClick={() => void requestPersist()} className="cursor-pointer border-b border-foreground text-foreground">
              Protect storage
            </button>
          ) : persisted === true ? (
            <span>persisted</span>
          ) : null}
          <span>doomgauge-v2</span>
        </div>
      </div>
    </>
  );
}
