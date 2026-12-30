# Architecture

```mermaid
flowchart LR
  Page["Reel page"] --> Collector["Collector + Closed Shadow Mirror"]
  Collector -->|"visit:save, focus:check, mirror:leave"| Worker["Background worker"]
  Worker -->|"mirror:changed, live sitting ACK"| Collector
  Worker <--> DB[("IndexedDB doomgauge-v2")]
  Popup["Popup (460×500)"] <-->|"#activity"| Worker
  App["App (4 views)"] <-->|"#activity"| Worker
  Mode{"WXT_DATA_MODE=fixtures"} -.->|"#activity alias"| Fixtures["Generated data"]
  Fixtures -.-> Popup
  Fixtures -.-> App
```

## Processes

| Process | Owns | Never does |
| --- | --- | --- |
| Collector | Detection, playback gate, `VisitTimer`, outbox, opt-in closed Shadow DOM Reel Mirror | Storage, network, reading other tabs |
| Worker | Sender checks, validation, IndexedDB (`visits`, `rollups`, `meta`), unified cross-platform sitting spine, opaque `tabId`-only focus kinematics, import/delete, optional quiet toolbar cue | DOM, reading tab URLs/titles |
| Pages | Reading activity/config/markers/stats, pure analysis (`src/ui/analysis/`), Weight Canvas views, local JSON/Markdown export & import | Direct IndexedDB access, network requests |

## Data flow

- **Permissions:** `alarms` only, plus host permissions strictly on `www.youtube.com`, `www.instagram.com`, `www.facebook.com`, and `www.tiktok.com`. Zero `tabs`, `history`, `storage`, or network permissions.
- **Collection:** Collector samples every 500 ms and on media/visibility/focus/route events, recording `Visit` facts (`passes`, `back`, SPA `entry`, `endCause`, `rate`, effective `mutedMs`, `loops`, `seeks`).
- **Unified Sitting Spine & Opaque Context:** The service worker tracks `tabId`-only focus switches (zero URLs/titles) for `switchBurst`, `returnedSameTab`, and Safe Exit (`previous-tab`), and returns live cross-platform sitting totals (`YT → IG → FB`) piggybacked on `visit:save` / `focus:check` ACKs.
- **Single-source config:** `MirrorConfig` (including `windDownMinutes` and `sessionGapMs`) and `DayMarkers` live in IndexedDB `meta`; updates broadcast `mirror:changed` to open tabs immediately.
- **Data ownership:** `visits:import` validates via `parseArchivedVisit`, merges idempotently by `id`, and rebuilds affected rollups; `visits:delete` removes a sitting's visits and rebuilds rollups.

## Storage

| Store | Key | Indexes | Kept |
| --- | --- | --- | --- |
| `visits` | `id` | `by_status`, `by_startedAt` | forever |
| `rollups` | `[date, platform]` | — | forever |
| `meta` | out-of-line | — | schema version, uptime windows, mirror config, day markers, last export timestamp |

- Strict-durability transactions; tab recovery on close (`≤5s` → `completed`, else `interrupted`); 5-minute alarm sweeps stale open visits (`>60s`).
