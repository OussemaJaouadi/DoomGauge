# v2 requirements

- **Contract:** personal, local, observation only. Counts and active time per platform per local day.
- Replaces the v1 contract (Git history before 2026-10-18). The v1 database `doomgauge-v1` is never opened.

## Scope

| In v2 | Out of v2 (not planned) |
| --- | --- |
| Collection on YouTube Shorts, Instagram Reels, Facebook Reels | Returns, recurrence, sessions, viewing distribution |
| Daily count, active time, quick skips per platform, per hour | Evidence dialogs, calendars, records tables |
| Popup (today's derived lines, dialogs for the logs), history page (day / 7d / 30d), review page (runs, endings, sleep edge, baselines) | Stop-loss editor, limits, blocking, goals, streaks, scores |
| JSON export: rollups for the selected range, every raw visit | Cloud, accounts, AI analysis |
| System / Light / Dark theme | Dev state-preview system |

## R1 · Detection

- Only dedicated viewers qualify: `/shorts/<id>` on `www.youtube.com`; `/reel/<id>` or `/reels/<id>` on `www.instagram.com` and `www.facebook.com`. Home feeds, messages, profiles and previews never qualify.
- `<id>` matches `^[\w-]{1,64}$`.
- Exactly one `<video>` must qualify: ≥50% of its area inside the viewport, and its center hit-test lands on the video or inside its own player container. The container is the nearest ancestor containing the hit; it must hold exactly one video, the video must cover ≥50% of its area within 2 px, and it is never `body`, `html`, `main` or `[role=main]`. A hit inside a dialog that does not contain the video is rejected.
- YouTube: when any `ytd-reel-video-renderer[video-id]` exists, the candidate must sit inside the renderer whose `video-id` equals the route id. Mismatch rejects; the check fails closed.
- Zero or more than one qualifying video means no reel.

## R2 · Visits

- A visit starts on the first eligible sample (R3) and ends when the route id changes, the viewer is left, the page unloads or the collector stops.
- Loops, pause and resume, hidden tabs and same-route player replacement keep the visit. Reopening the same id later is a new visit.
- Counted at its start. Status: `open` → `completed` (final) or `interrupted` (may be replaced by a later revision).

## R3 · Active time

Every condition is required at each sample:

| Gate | Source |
| --- | --- |
| Document visible and focused | `visibilityState`, `document.hasFocus()` |
| Active tab in the focused window | background check, leased 5 s |
| Qualifying reel (R1) | detector |
| Playing | `!paused && !ended && !seeking && readyState ≥ 3` |
| Not buffering | `waiting` sets it; `playing`, `seeked` or advancing `currentTime` clears it; `stalled` is ignored |

- Sample every 500 ms and synchronously on media, visibility, focus and route events.
- **One clock domain:** `startedAt` is `Date.now()` once. Every other stored number is an integer millisecond offset from `performance.now()` at start. The wall clock only gates continuity: a sample adds time only if `0 < delta ≤ 1500 ms` and `|wallDelta − delta| ≤ 250 ms`.
- Invariant: `activeMs === Σ(span.to − span.from)` exactly. The background rejects anything else.
- Gaps, sleep and clock jumps add nothing.

## R4 · Saving

- Snapshot immediately on start; within 250 ms of an eligibility change; every 2 s while eligible; on hidden and blur; `completed` on `pagehide`; `interrupted` on extension invalidation. No periodic writes while idle.
- Snapshots carry the whole visit with an increasing revision. Resends are idempotent.
- The outbox retries each visit independently. Transient failures back off `1, 2, 4, 8, 16, 30 s` and drop after 8 attempts. Permanent rejections drop at once. Dropped counts are reported on the next save and shown as "saving issues".
- The background is the only IndexedDB client. It acknowledges after the transaction commits.
- Per visit, in one transaction: same `tabId`, `documentId`, `platform`, `startedAt`; revision strictly higher or no-op; `completed` is final; `endedOffset` and `activeMs` never decrease; all spans but the last are immutable, the last may only grow.
- Tab closed: open visits with a checkpoint in the last 5 s become `completed`, older ones `interrupted`. Boot and a 15-minute alarm mark open visits idle for 60 s as `interrupted`. Browser downtime is never counted.

## R5 · Measurements

- `DayRollup` per `(local date, platform)`: `visits`, `completed`, `quickSkips`, `activeMs`, `hourMs[24]`. Maintained on every accepted save by subtracting the previous revision's contribution and adding the new one.
- Spans split at local hour and local day boundaries. Counts belong to the start day.
- Quick skip: `completed` visit with `activeMs < 3000`.
- Raw visits and rollups are kept forever. Nothing is deleted automatically; the raw visits are the analysis source.
- Missing rows are zero. There are no inferred values.

## R6 · Messages and validation

- Collector → background: `visit:save`, `focus:check`. Page → background: `activity:query`, `visits:query`. Background → pages: `activity:changed`.
- Every message: `sender.id === chrome.runtime.id` and a known `type`.
- Collector messages: `sender.tab.id`, `frameId === 0`, string `documentId`, sender URL and origin on a supported host, and `visit.platform` equal to the host's platform.
- `activity:query` and `visits:query` only from the extension's own pages. Range ≤ 400 days.
- `visits:query` returns stored visits ordered by `startedAt` then `id`, at most 2000 per page, strictly after an optional cursor `{startedAt, id}`, optionally limited to local days `fromDate..toDate` by start time (≤ 400 days). The background envelope (`tabId`, `documentId`, `receivedAt`) is stripped.
- Payloads are copied field by field. Unknown fields are dropped. Bounds: `now − 36 h ≤ startedAt ≤ now + 60 s`; `0 ≤ endedOffset ≤ 36 h`; ≤ 2000 integer spans, strictly ordered, within `endedOffset`; `videoMs` in `1..86 400 000`; `revision ≥ 1`.
- Per-tab rate limit: 20 saves burst, 1 per second sustained.

## R7 · Pages

- Popup (R14), history page, review page (R15). History: Day / 7d / 30d, date stepping for Day, per-platform totals for the range, one column per day or hour, two exports (R8), theme switch.
- Every string lives in `src/ui/copy.ts`. No judgement words, no streaks, no scores, no goals, no deltas against a target. The only comparison is the owner's own baseline (R13).
- Colour is a map, never a grade: platform hues for platforms, one hue for runs, one hue for the night window, ink levels for density, grey for data quality.
- Regions show loading, ready, empty and error with one Retry. Zero is a valid value.

## R8 · Export

- Two local downloads, one envelope: `{ schema: 1, kind, exportedAt, timeZone, rows }`, minified. `timeZone` is the IANA zone the browser used for local days.

| `kind` | Rows | Extra fields | Filename |
| --- | --- | --- | --- |
| `rollups` | `DayRollup` for the selected range | `fromDate`, `toDate` | `doomgauge-rollups-YYYY-MM-DD.json` |
| `visits` | every stored `Visit`, ordered by `startedAt` | — | `doomgauge-visits-YYYY-MM-DD.json` |

- No data gives `rows: []`. No network.
- The visit export pages through `visits:query` until a page comes back short. A failed page fails the whole export with one Retry; nothing partial is downloaded.

## R9 · Privacy and permissions

- Permissions: `alarms` only. Host permissions: the three `www.` hosts.
- Stored: platform, route id, timestamps, spans, video length. Never URLs, titles, query strings or page text.
- IndexedDB `doomgauge-v2` only. Theme preference in extension-origin `localStorage` (one enum; pages on the web cannot read it). No network, no cookies, no `chrome.storage`.

## R10 · Theme

- System / Light / Dark. System follows OS changes. Applied before first paint. Changes mirror to other open extension pages.
- Text ≥ 4.5:1, essential controls and focus ≥ 3:1 in both themes.

## R11 · Build modes

- `WXT_DATA_MODE=fixtures` builds only popup and history against generated data via the `#activity` alias. Unset or `live` builds everything against real records. Fixture code is absent from the live build.

## R12 · Runs and derived visit facts

- Visit class, from stored fields only: `open`, `interrupted`, `skip` (completed, `activeMs < 3000`), else by completion `activeMs / videoMs`: `loop` (> 1), `full` (≥ 0.9), `skim` (< 0.9). No `videoMs` → `unknown` completion; such visits are excluded from completion statistics, never from counts.
- Attention ratio: `activeMs / endedOffset`.
- Run: visits of any platform, ordered by `startedAt`, where each visit starts no more than `RUN_GAP_MS = 180 000` after the previous visit's end (`startedAt + endedOffset`). A run belongs to the local day it starts on. Open visits are included; a run whose last visit is `open` is "open now".
- Run facts: start, end, wall ms, active ms, visit count, pace (visits per active minute), platform sequence, hops (platform changes) with their position as a fraction of wall time, first platform, ending class (class of the last visit), rebound (`true` when the next run starts within `REBOUND_MS = 900 000` of this run's end), gap to the next run on the same day.
- Anatomy: the run's visits split by wall time into first third and last third; for each third: pace, mean completion, skip share, attention ratio. Runs shorter than `ANATOMY_MIN_MS = 180 000` are excluded from anatomy.
- Gap median: median of gaps between consecutive runs on the same local day.
- Offline window per night: last visit end on day D to first visit start on day D+1. Undefined when either day has no visits; undefined is shown as unknown.
- Night share: active ms in local hours 18–23 and 0–5 over all active ms. Concentration: share of active ms in the three busiest hours of the range's aggregated 24-hour vector.
- Across weeks (needs 28 recorded days, else shown as shapes): weekday profile, week-to-week similarity of the hour vector (cosine), drift of first and last visit time, platform share per week, and `(day total, next day's first visit time)` pairs.
- Thresholds are shown on the page that uses them.

## R13 · Baseline

- A baseline is the owner's own history, never a target. Popup: for each tile, the same metric computed for each of the previous 28 local days, cut at today's clock time; shown as the min–max range with today's value as a dot. Days with no visits count as zero for totals and run counts and are excluded from medians and ratios. Fewer than 7 usable days → no bar.
- Review: a metric for the selected 7 or 30 days against the same metric for each of the previous 4 non-overlapping windows of the same length. Same rules.
- No arrows, no colour for above or below. A dot on a line.

## R14 · Popup

- 420 × 400, today only, no tabs. From top: a 24-cell hour line (cell colour = platform with the most active ms in that hour, now outlined), six tiles, the offline line, Open review.
- Tiles: active time (platform donut, reels), runs (longest), gap median, pace start → end of runs, night share, endings (full · skim · skip, open now, rebounds). Each tile is a button with a baseline bar (R13).
- Dialogs, inside the popup, one per tile plus the offline line: Active (hour strip, platform table with attention ratio), Runs (24-hour line, run list), Gaps, Inside runs (anatomy dumbbells per run, hop, ending), Night, Endings, Offline (last reel → first reel for the last 7 nights). Native `<dialog>`: Close button, Escape, backdrop click. Focus returns to the tile.
- The popup refreshes on `activity:changed` as today. No badge, no counter on the icon, no notification ever.

## R15 · Review page

- Sections in order: filters (R19), baseline glyph row (active donut, runs per day, gap dots with median, run length histogram with p90, night ring; each with its R13 bar), runs timeline (one 24-hour line per day, bars = wall time, segments = platforms, end mark = ending class, arc = return within 15 min, night window shaded), inside a run (dumbbells over all runs in range, hop position by thirds), how runs end (ending classes, returns at 5 / 15 / 30 with coverage, first platform, repeats), viewing (R18), sleep edge (one line per night), recurring slots over the 24-cell density (R16), records (R18), across weeks (five panels, shapes until 28 recorded days).
- Range 7 / 30 days with stepping. A day row opens the day view: 24-hour strip with runs numbered, then one table per run (start, platform, reel id, active, video, watched ratio, end class) with a back link.
- Reads once when opened. No refresh, no live data. A line says when it was read.
- Thresholds and the night window are printed in the footer with their swatches.

## R16 · Recurrence

- Run starts fall into 30-minute local bins. A bin recurs when runs started in it on at least 3 recorded-activity days and on at least 30% of the recorded-activity days of the range. Adjacent recurring bins merge into one slot; a slot never crosses midnight.
- Shown with its denominator: "on 5 of 12 recorded days". Fewer than 3 recorded days → unavailable, not zero.

## R17 · Returns and repeats

- Return horizons: 5, 15 and 30 minutes after a run's end. A return is another run starting within the horizon. Origins are runs in the range; targets may lie past the range end, so the read extends past it.
- A run is covered for a horizon when `now ≥ run.end + horizon`. Counts are always shown as observed counts. A percentage appears only when every origin is covered. Never claim an absence.
- Repeat visit: a visit whose platform and reel id already occurred earlier in the range. Loops are one visit. Repeats are counted and marked, never judged.

## R18 · Viewing and records

- Viewing: visit active-time distribution in buckets `<3 s, 3–10 s, 10–30 s, 30–60 s, 1–2 min, 2 min+`, stacked by platform; completion distribution in `<0.25, 0.25–0.5, 0.5–0.9, 0.9–1, loop`, visits without a video length counted separately as unknown; quick-skip count, and the median and mean active time of completed visits.
- Records: every visit of the range in a table. Filters: platform set, quick skips only. Sort: start, active, elapsed, ascending or descending. Page sizes 10 / 25 / 50, default 10, pagination above the table. Filters and sorting apply before pagination. Columns: start, platform, reel, active, elapsed, video, watched, class, repeat mark.

## R19 · Dayparts and filters

- Dayparts by run start hour: night 00–06, morning 06–12, afternoon 12–18, evening 18–24. A filter is a set of dayparts combined with OR, and a set of platforms. The empty set means all.
- Filters apply to every section of the review page and to Records, before any computation. The footer prints the active filter. Baselines use the same filter on their windows.
- Missing coverage or an empty denominator is unavailable, never zero.

## R20 · Visit shape 2 (collector facts)

- `Visit` gains optional fields, all copied field by field and bounded: `passes` (0..10 000, reels that became the route without playing ≥ 1 s since the previous visit), `back` (the route id equals the reel of the visit before), `entry` (`feed` · `link` · `external`, from the referrer host category on the first visit after a page load only), `endCause` (`next` · `ended` · `closed` · `left`, set when the visit completes), `rate` (max `playbackRate` seen while counting, 0.25..16), `mutedMs` (active ms while muted, ≤ `activeMs`).
- Old visits read as unknown for every new field. Nothing else about the save contract changes.

## R21 · Uptime

- The worker records an alive tick on startup, on every alarm and on every handled message, at most once a minute, into `meta` under `uptime`: windows `{from, to}` joined when ticks are < 20 min apart, capped at 5000 windows.
- `uptime:query` from extension pages returns windows overlapping `fromDate..toDate` (≤ 400 days).
- Coverage: an interval is covered when ≥ 95% of it lies inside uptime windows. Returns count only covered follow-ups; a night whose gap is < 50% covered is marked "browser closed"; percentages need every origin covered.

## R22 · Settings

- Extension-origin localStorage, one key each, like the theme: `doomgauge.sessionGap` (60 000 · 180 000 · 300 000, default 180 000), `doomgauge.nightWindow` (`18-6` · `22-6`, default `18-6`), `doomgauge.openOn` (`overview` · `trends` · `time`, default `overview`). Invalid values fall back to the default.
- Every page and the popup recompute from the setting. Changes mirror across open pages through the storage event.

## R23 · App

- One page, `app.html`, hash routes: `#/overview`, `#/time`, `#/runs`, `#/nights`, `#/viewing`, `#/records`, `#/trends`, `#/platform/<platform>`, `#/settings`. Query holds `range` (day · 7d · 30d · 90d · from,to), `to`, `platform`, `daypart`, `day`, `drawer`. Unknown routes go to the open-on page.
- Sidebar: pages, platforms, settings, theme. Collapses to icons under 1200 px. Keys: `[` `]` step the date, `1`–`9` open pages, `Esc` closes the drawer, `?` lists keys.
- Evidence drawer on the right, non-modal: title, the rule in one line, the denominator, rows. Keys: `returns:<min>`, `runs`, `visit:<id>`, `day:<date>`, `bucket:<kind>:<index>`, `slot:<fromMin>`, `night:<date>`, `repeats`. Rows link to the day, the session and the record.
- Each block owns its state: loading, ready, empty, unavailable, error with one Retry.
- The history and review pages are removed. Popup is 540 × 580: active time and reels first, then the derived lines, then the offline line and "Open app".

[Design](design.md) · [Status](tasks.md)
