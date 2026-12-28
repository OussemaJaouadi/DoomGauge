# Architecture

```mermaid
flowchart LR
  Page["Reel page"] --> Collector["Collector (content script)"]
  Collector -->|"visit:save, focus:check"| Worker["Background worker"]
  Worker <--> DB[("IndexedDB doomgauge-v2")]
  Popup["Popup"] -->|"activity:query, visits:query"| Worker
  App["App (app.html)"] -->|"visits:query, uptime:query"| Worker
  Worker -->|"activity:changed"| Popup
  Worker -->|"activity:changed"| App
  Mode{"WXT_DATA_MODE=fixtures"} -.->|"#activity alias"| Fixtures["Generated rollups"]
  Fixtures -.-> Popup
  Fixtures -.-> App
```

## Processes

| Process | Owns | Never does |
| --- | --- | --- |
| Collector | Detection, playback gate, visit timer, outbox | Storage, network |
| Worker | Sender checks, validation, IndexedDB, rollups, maintenance | DOM |
| Pages | Reading rollups and visits, analysis (runs, baselines), theme, export | Writes to activity data |

## Data flow

- Collector samples every 500 ms and on media, visibility, focus and route events. A visit starts on the first eligible sample.
- Snapshots go to the worker on start, on eligibility change, every 2 s while counting, on hidden or blur, and `completed` on page hide.
- The worker validates the sender and payload, checks ownership and revision, writes the visit and moves rollup contributions in one transaction, then acknowledges with the tab's focus state.
- Pages read `DayRollup` rows for a date range and refresh when the worker reports an overlapping change or the page becomes visible.
- The popup reads today plus 28 days of visits and derives sessions, gaps, pace, night share, endings and the offline window in the page; the app reads the range plus its baseline windows once per route. Pure functions in `src/ui/analysis/`; settings (session gap, night window) come from extension-origin localStorage.
- The worker records uptime windows in `meta` (alive ticks joined when < 20 min apart); pages use them as coverage: a follow-up window or a night the browser did not witness is unavailable, not zero.
- Visit shape 2 adds optional collector facts: passes, back, entry route, end cause, playback rate, muted time. Old visits read as unknown.
- The visit export pages through the `visits` store 2000 at a time in `(startedAt, id)` order; the worker strips `tabId`, `documentId` and `receivedAt` before answering.

## Storage

| Store | Key | Indexes | Kept |
| --- | --- | --- | --- |
| `visits` | `id` | `by_status`, `by_startedAt` | forever |
| `rollups` | `[date, platform]` | — | forever |
| `meta` | out-of-line | — | schema version, uptime windows |

- One connection per worker lifetime; readwrite transactions use strict durability and resolve on commit.
- Recovery: tab closed → open visits with a checkpoint in the last 5 s become `completed`, older ones `interrupted`; a 15-minute alarm interrupts visits idle for 60 s. Nothing is deleted. Browser downtime is never counted.

[Requirements](../.spec/doom-gauge-v2/spec.md) · [Design](../.spec/doom-gauge-v2/design.md)
