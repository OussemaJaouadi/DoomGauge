// Local JSON downloads (R8). One envelope for both kinds so an analyst needs one reader.

import type { DayRollup, Visit } from '../shared/visit';
import type { DateRange } from './summarize';

export const EXPORT_SCHEMA = 1;
export type ExportKind = 'rollups' | 'visits';

interface Envelope {
  schema: typeof EXPORT_SCHEMA;
  kind: ExportKind;
  exportedAt: number;
  /** IANA zone the browser used for local days, so `startedAt` can be re-bucketed elsewhere. */
  timeZone: string;
  fromDate?: string;
  toDate?: string;
  rows: DayRollup[] | Visit[];
}

export function localTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function buildRollupsExport(days: DayRollup[], range: DateRange, exportedAt: number, timeZone: string): string {
  const envelope: Envelope = {
    schema: EXPORT_SCHEMA,
    kind: 'rollups',
    exportedAt,
    timeZone,
    fromDate: range.fromDate,
    toDate: range.toDate,
    rows: days,
  };
  return JSON.stringify(envelope);
}

export function buildVisitsExport(visits: Visit[], exportedAt: number, timeZone: string): string {
  const envelope: Envelope = { schema: EXPORT_SCHEMA, kind: 'visits', exportedAt, timeZone, rows: visits };
  return JSON.stringify(envelope);
}

export function exportFilename(kind: ExportKind, dateKey: string): string {
  return `doomgauge-${kind}-${dateKey}.json`;
}

export function downloadExport(json: string, filename: string, doc: Document = document): void {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = doc.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  doc.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
