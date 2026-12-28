# Features

| Area | In v2 | Out, not planned |
| --- | --- | --- |
| Collection | Dedicated reel viewers on three platforms; focused playback only; one clock domain | Feeds, messages, previews |
| Reliability | Revisioned snapshots, per-visit retry, tab-close recovery, stale sweep, raw visits kept forever | Backup and restore |
| Popup, 540 × 580 | Today: active time and reels lead, then sessions, gap, pace, night share, endings, offline window; each opens a dialog with the records; baseline is the owner's last 28 days | Scores, streaks, limits, goals, badges |
| App | One page, sidebar: Overview, Time (calendar, strips with the previous range, by-day, weekdays), Sessions (timeline, inside, begin and end, returns at 5 / 15 / 30 with coverage), Nights (sleep edge, night share, drift, evening slots), Viewing (facts and distributions), Records (filter, sort, paginate), Trends, one page per platform, Settings. URL holds the view; keys; evidence drawer behind every number | Intent, mood, content |
| Measurement | Sessions by a configurable gap; night window setting; own baselines with percentiles; uptime coverage; collector facts: passes, back, entry route, end cause, playback rate, muted time | Clinical scores |
| Export | Rollups for the selected range; every raw visit, for analysis in any tool | Cloud sync |
| Theme | System / Light / Dark, applied before first paint | — |
| Development | `fixtures` build with generated data, separate output folder | Dev previews inside the live build |

```mermaid
flowchart LR
  Observe["v2: observe"] --> Live["Live verification"]
  Live --> Later["Later, if wanted: limits, richer insight"]
```

- No cloud, blocking or clinical scores. Facts only.

[Requirements](../.spec/doom-gauge-v2/spec.md) · [Status](../.spec/doom-gauge-v2/tasks.md)
