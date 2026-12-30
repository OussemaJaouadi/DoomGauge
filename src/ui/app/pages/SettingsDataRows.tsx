// Local data ownership rows in Settings: JSON export/import merge, pattern-brief.md,
// `navigator.storage.persist()`, and true IndexedDB store statistics.

import { useEffect, useRef, useState } from 'react';

import { importVisits, markExported, readActivity, readAllVisits } from '#activity';
import { MAX_IMPORT_VISITS, type ImportSummary, type StoreStats, type UptimeWindow } from '../../../shared/messages';
import type { DayMarkers, MirrorConfig } from '../../../shared/mirror';
import { addDays, localDateKey } from '../../../shared/time';
import type { Visit } from '../../../shared/visit';
import { copy } from '../../copy';
import { buildPatternBrief, downloadMarkdown } from '../../exportBrief';
import { buildRollupsExport, buildVisitsExport, downloadExport, exportFilename, localTimeZone } from '../../exportJson';
import { formatCount, formatDateLong } from '../../format';
import { Notice } from '../../Notice';
import { IconDatabase, IconDownload, IconFile, IconShield, IconUpload } from './SettingsIcons';

interface SettingsDataRowsProps {
  mirror: MirrorConfig;
  visits: Visit[];
  uptime: UptimeWindow[];
  markers: DayMarkers;
  stats?: StoreStats;
  pullThresholdMs: number;
  today: string;
  onImported: () => void;
  onRefreshStats: () => void;
}

const BACKUP_STALE_MS = 30 * 86_400_000;
const MAX_IMPORT_BYTES = 25 * 1024 * 1024;

export function SettingsDataRows({ mirror, visits, uptime, markers, stats, pullThresholdMs, today, onImported, onRefreshStats }: SettingsDataRowsProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ title: string; detail: string } | undefined>(undefined);
  const [importNote, setImportNote] = useState<ImportSummary | undefined>(undefined);
  const [persisted, setPersisted] = useState<boolean | undefined>(undefined);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    if (typeof navigator !== 'undefined' && navigator.storage?.persisted) {
      void navigator.storage.persisted().then((ok) => { if (!cancelled) setPersisted(ok); }, () => undefined);
    }
    return () => { cancelled = true; };
  }, []);

  const requestPersist = async () => {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return;
    setPersisted(await navigator.storage.persist().catch(() => false));
  };

  const exportRollups = async () => {
    setBusy(true); setError(undefined); setImportNote(undefined);
    try {
      const range = { fromDate: addDays(today, -29), toDate: today };
      const activity = await readActivity(range);
      downloadExport(buildRollupsExport(activity.days, range, Date.now(), localTimeZone()), exportFilename('rollups', today));
    } catch (cause: unknown) {
      setError({ title: copy.exportFailed, detail: cause instanceof Error ? cause.message : copy.exportFailed });
    } finally { setBusy(false); }
  };

  const exportVisits = async () => {
    setBusy(true); setError(undefined); setImportNote(undefined);
    try {
      downloadExport(buildVisitsExport(await readAllVisits(), Date.now(), localTimeZone()), exportFilename('visits', localDateKey(Date.now())));
      await markExported().catch(() => undefined);
      onRefreshStats();
    } catch (cause: unknown) {
      setError({ title: copy.exportFailed, detail: cause instanceof Error ? cause.message : copy.exportFailed });
    } finally { setBusy(false); }
  };

  const exportBrief = () => {
    downloadMarkdown(buildPatternBrief(visits, uptime, markers, today, mirror, 14, pullThresholdMs), `doomgauge-brief-${today}.md`);
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true); setError(undefined); setImportNote(undefined);
    try {
      if (file.size > MAX_IMPORT_BYTES) {
        throw new Error('File exceeds the 25 MB local import limit.');
      }
      const parsed = JSON.parse(await file.text()) as unknown;
      let rows: unknown[] | undefined;
      if (Array.isArray(parsed)) {
        rows = parsed;
      } else if (typeof parsed === 'object' && parsed !== null) {
        const envelope = parsed as { kind?: unknown; rows?: unknown };
        if (envelope.kind !== undefined && envelope.kind !== 'visits') {
          throw new Error('Expected a visits backup JSON (not a rollups export).');
        }
        if (Array.isArray(envelope.rows)) rows = envelope.rows;
      }
      if (!rows) throw new Error('Expected a DoomGauge visits JSON file.');
      if (rows.length > MAX_IMPORT_VISITS) {
        throw new Error(`Import exceeds ${formatCount(MAX_IMPORT_VISITS)} visits; split the file and import in parts.`);
      }
      setImportNote(await importVisits(rows));
      onImported();
      onRefreshStats();
    } catch (cause: unknown) {
      setError({ title: 'Import failed', detail: cause instanceof Error ? cause.message : 'Import failed.' });
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const backupOverdue = stats && stats.totalVisits > 0
    && (stats.lastExportedAt === undefined || Date.now() - stats.lastExportedAt > BACKUP_STALE_MS);

  return (
    <>
      <div className="grid grid-cols-1 gap-4 px-5 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-10">
        <div className="flex items-start gap-3.5">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border bg-accent/55 text-foreground">
            <IconDownload />
          </span>
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-medium text-foreground">Backup, import &amp; summary</span>
            <span className="max-w-[500px] text-xs leading-relaxed text-muted-foreground">
              Stays on this device. Import merges safely without duplicates.
            </span>
          </div>
        </div>
        <div className="flex flex-col gap-2 md:items-end">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button type="button" disabled={busy} onClick={() => void exportVisits()} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-foreground bg-foreground px-3 font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-40 motion-reduce:transition-none">
              <IconDownload /><span>Export JSON</span>
            </button>
            <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border bg-background px-3 text-foreground transition-colors hover:bg-accent disabled:opacity-40 motion-reduce:transition-none">
              <IconUpload /><span>Import</span>
            </button>
            <button type="button" disabled={busy} onClick={exportBrief} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-transparent px-2.5 text-muted-foreground transition-colors hover:border-border hover:text-foreground disabled:opacity-40 motion-reduce:transition-none">
              <IconFile /><span>14d brief</span>
            </button>
            <button type="button" disabled={busy} onClick={() => void exportRollups()} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-transparent px-2.5 text-muted-foreground transition-colors hover:border-border hover:text-foreground disabled:opacity-40 motion-reduce:transition-none">
              <span>30d rollups</span>
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void handleImportFile(e.target.files?.[0])} />
          </div>
          {importNote ? (
            <span className="font-mono text-xs text-muted-foreground">
              Imported: +{importNote.added} added, {importNote.updated} updated, {importNote.skipped} skipped.
            </span>
          ) : null}
          {error ? <Notice kind="error" title={error.title} detail={error.detail} /> : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 px-5 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-10">
        <div className="flex items-start gap-3.5">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border bg-accent/55 text-foreground">
            <IconDatabase />
          </span>
          <div className="flex flex-col gap-0.5">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="text-sm font-medium text-foreground" title="IndexedDB: doomgauge-v2">Local storage</span>
            </div>
            <span className="max-w-[500px] text-xs leading-relaxed text-muted-foreground">
              {stats
                ? `${formatCount(stats.totalVisits)} visits across ${stats.recordedDays} days${stats.oldestDate ? ` (since ${formatDateLong(stats.oldestDate)})` : ''}.${backupOverdue ? ' Last backup over 30 days ago.' : ''}`
                : 'Your activity stays in this browser.'}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs md:justify-end">
          {persisted === false ? (
            <button
              type="button"
              onClick={() => void requestPersist()}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border bg-background px-3 text-foreground transition-colors hover:bg-accent motion-reduce:transition-none"
            >
              <IconShield />
              <span>Protect storage</span>
            </button>
          ) : persisted === true ? (
            <span className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-foreground">
              <IconShield />
              <span>Persisted</span>
            </span>
          ) : null}
        </div>
      </div>
    </>
  );
}
