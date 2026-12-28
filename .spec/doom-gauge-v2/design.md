# v2 implementation design

- Behavior: [Requirements](spec.md). Rules first, then code, then tests.

## Layout

Grouped by feature. A file is named by what it does.

| Path | Responsibility |
| --- | --- |
| `src/shared/visit.ts` | `Visit`, `ActiveSpan`, `DayRollup`, `Platform`, `PLATFORMS`, `QUICK_SKIP_MS` |
| `src/shared/messages.ts` | Message unions, failure codes, `isPermanent`, query parsing (`activity:query`, `visits:query`), `isDayRollup` |
| `src/shared/parseVisit.ts` | `parseVisit`, `parseSaveRequest`: the save contract bounds |
| `src/shared/platforms.ts` | Hosts, `platformForUrl`, `reelIdFromUrl` |
| `src/shared/time.ts` | `localDateKey`, `splitByLocalHour` |
| `src/collector/detector.ts` | `findReel` (R1) |
| `src/collector/visitTimer.ts` | `VisitTimer` (R2, R3 clock rules) |
| `src/collector/outbox.ts` | `Outbox` (R4 retry rules) |
| `src/collector/collector.ts` | `startCollector`: events, sampling, checkpoints, focus lease |
| `src/background/database.ts` | `openDatabase`, `runTransaction` |
| `src/background/rollup.ts` | `contributions`, `applyDelta` (pure) |
| `src/background/saveVisit.ts` | One-transaction save with ownership and revision rules |
| `src/background/maintenance.ts` | `recoverTab`, `sweepStaleOpenVisits`; nothing deletes data |
| `src/background/readActivity.ts` | Rollup range read, paged visit read (`readVisits`), `activity:changed` broadcast |
| `src/background/handleMessage.ts` | Sender checklist, rate limit, dispatch, focus check |
| `src/ui/activitySource.live.ts` / `.fixtures.ts` | Same interface; chosen by the `#activity` alias |
| `src/ui/useActivity.ts` | Coalesced reads, refresh on change and visibility |
| `src/ui/format.ts`, `copy.ts`, `theme.ts`, `exportJson.ts` | The only formatters, strings, theme logic; the two export envelopes |
| `src/ui/*.tsx` | `PopupApp`, `HistoryApp`, `PlatformRow`, `StackedBars`, `RangeSwitch`, `DateNav`, `ThemeSwitch`, `Notice` |
| `src/ui/styles/` | `tokens.css` (all tokens, both themes), `base.css`, `popup.css`, `history.css` |
| `src/entrypoints/` | Background, three content scripts, `popup/`, `activity/` (the history page; WXT reserves the name `history` for a Chrome page override) |
| `src/ui/summarize.ts` | Ranges, hour columns, per-platform totals, day rows |
| `src/ui/analysis/classify.ts` | Visit class, completion, attention ratio (R12) |
| `src/ui/analysis/runs.ts` | `buildRuns`, run facts, hops, endings, rebounds, gap median |
| `src/ui/analysis/anatomy.ts` | First-third versus last-third per run and aggregated |
| `src/ui/analysis/nights.ts` | Offline windows, night share, concentration |
| `src/ui/analysis/baseline.ts` | Day-cut and window baselines (R13) |
| `src/ui/analysis/weeks.ts` | Across-weeks panels (R12, last bullet) |
| `src/ui/analysis/recurrence.ts` | 30-minute bins, recurring slots with denominator (R16) |
| `src/ui/analysis/returns.ts` | Returns at three horizons with coverage; repeat visits (R17) |
| `src/ui/analysis/viewing.ts` | Visit duration and completion distributions, quick-skip stats (R18) |
| `src/ui/analysis/records.ts` | Filter, sort, paginate visits (R18) |
| `src/ui/analysis/dayparts.ts` | Daypart and platform filter (R19) |
| `src/ui/useVisits.ts` | Reads visits for a date range once; popup variant refreshes on change |
| `src/ui/ReviewApp.tsx`, `src/ui/review/*.tsx` | Review sections, day view |
| `src/ui/popup/*.tsx` | Tiles, hour line, `<dialog>` wrapper, the seven dialogs |
| `src/ui/activitySource.*.ts` | `readActivity(range)`, `readVisits(range)` and `readAllVisits()` (both page via `collectVisits`), `onActivityChanged(listener)`; live one validates rollup rows individually |

- Constants sit next to their single user. Contract constants sit in the shared file that owns the contract.
- Tests are colocated `*.test.ts`; `bunfig.toml` limits discovery to `src/`.

## Data

```ts
interface ActiveSpan { from: number; to: number }                 // integer ms offsets from startedAt
interface Visit {
  id: string; platform: Platform; reelId?: string;
  startedAt: number; endedOffset: number; activeMs: number; spans: ActiveSpan[];
  videoMs?: number; revision: number; status: 'open' | 'completed' | 'interrupted';
}
interface StoredVisit extends Visit { tabId: number; documentId: string; receivedAt: number }
interface DayRollup {
  date: string; platform: Platform;
  visits: number; completed: number; quickSkips: number; activeMs: number; hourMs: number[];
}
```

## Storage

Database `doomgauge-v2`, schema 1.

| Store | Key | Indexes |
| --- | --- | --- |
| `visits` | `id` | `by_status`, `by_startedAt` |
| `rollups` | `[date, platform]` | — |
| `meta` | out-of-line | `schema-version` |

- One open promise per factory per worker lifetime; `onversionchange` and `onclose` invalidate it; a rejected open is retried on the next call.
- Readwrite transactions use `durability: 'strict'` and resolve on `oncomplete`.
- Schema upgrades are numbered, additive and atomic; a newer stored schema is refused untouched.

## Flows

```mermaid
sequenceDiagram
  participant P as Page video
  participant C as Collector
  participant B as Background
  participant D as IndexedDB
  P->>C: media / visibility / route events, 500 ms timer
  C->>C: findReel → eligible? → VisitTimer.sample
  C->>B: visit:save {visit, droppedSinceAck}
  B->>B: sender checklist, parseVisit, rate limit, focused?
  B->>D: get prev → checks → put visit → rollup −prev +next
  D-->>B: oncomplete
  B-->>C: {ok, focused, revision}
  B-->>B: debounce → activity:changed {dates}
```

```mermaid
stateDiagram-v2
  [*] --> open: first eligible sample
  open --> open: later revision
  open --> completed: route change / viewer left / pagehide / tab closed within 5 s of a checkpoint
  open --> interrupted: invalidated / tab closed later / idle 60 s
  interrupted --> open: newer revision from a live collector
  interrupted --> completed: final snapshot
  completed --> [*]
```

## UI reads

- `useActivity(range)` asks `#activity` once per range, coalesces concurrent calls, refreshes on `activity:changed` for overlapping dates and when the page becomes visible. Failures keep the last data and offer one Retry.
- Analysis runs in the page from pure functions over `Visit[]`; the popup reads today plus 28 days for baselines, the review page reads the range plus four prior windows. No new stores, no new permissions.
- Visit export: `readAllVisits()` sends `visits:query` with the last row of each page as the cursor until a page is short; the page builds the envelope and downloads once, or shows one error notice with Retry.
- Theme: `readTheme()` from `localStorage` before React mounts; `applyTheme` sets `data-theme` and `color-scheme`; a `storage` listener mirrors other pages; a `matchMedia` listener follows the OS under System.
