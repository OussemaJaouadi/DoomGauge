# Product plan · the whole app, once

One plan for the shape, the measurements and the look. Reviewed once, then built end to end. Boards: canvas "DoomGauge v2 directions", page **Product plan**.

## 1. Shape

| Surface | Job | Opens |
| --- | --- | --- |
| Popup, 540 × 580 | Today: active time and reels lead, then the derived lines; glance only | Dialogs for today's records, signals and sessions; "Open app" |
| App, `app.html` | One page, left sidebar, hash routes | Every page below; the evidence drawer |

- Routes carry the whole view: `#/runs?range=7d&to=2026-10-23&platform=instagram&daypart=evening,night&day=2026-10-21&drawer=returns:15`. Reload, back, forward and bookmarks keep it.
- Global controls on every page: range (Day · 7d · 30d · 90d · custom), date stepping, platform and daypart filters, session gap, read time.
- Every number is a button. It opens the **evidence drawer** on the right: the rule in one line, the denominator, and the rows behind the number. Rows link to the day and to the record.
- Keyboard: `[` `]` step dates, `1`–`9` pages, `Esc` closes the drawer, `?` lists the keys.

## 2. Pages

| Page | Answers | Blocks | Drawer rows |
| --- | --- | --- | --- |
| Overview | Where does this range sit against my own history? | Five instruments with baseline band and percentile; platform share and rows; compressed runs timeline; recurring slots; sleep edge mini | Runs, visits, nights behind each instrument |
| Time | When, day by day, hour by hour? | Seven-column calendar with density per day; strips per day with the previous range as ghost; by-day table; weekday totals (30d+) | The day's visits by session |
| Runs | How do sittings start, evolve and end? | Timeline; inside a run; endings; returns at 5 / 15 / 30 with coverage; passes per run; entry route | Runs, pairs origin → target |
| Nights | What happens around sleep? | Sleep edge per night; night share; last and first reel drift; recurring evening slots | Nights, visits in a slot |
| Viewing | How do I watch a reel? | Length and completion histograms; repeats; loops; pace; muted share; playback rate; end cause | Visits in a bucket |
| Records | Which visits, exactly? | Filter, sort, paginate; repeat and back marks | One visit: spans drawn on its dwell |
| Trends | What changes across weeks? | Weekday profile; week similarity; drift; platform substitution; dose lag; shapes until 28 recorded days | Weeks |
| Platform ×3 | The same questions for one platform | Overview and Runs blocks with the platform fixed, plus share of total and that platform's baselines | Same |
| Settings | What are the rules? | Session gap 60 s / 3 min / 5 min; night window 18–06 / 22–06; open on Overview / Trends / Time; theme; exports; data size; about | — |

## 3. Metric catalogue

Facts are recorded. Derived values are computed with a stated rule. Baselines are the owner's own history. Nothing is a score.

| Metric | Rule | Denominator | Reads as | Needs |
| --- | --- | --- | --- | --- |
| Active time | Σ focused playback spans | — | Fact | have |
| Visits, completed, quick skips | R2, R5 | completed for skip share | Fact | have |
| Attention ratio | active / dwell | visits | How much of viewer time played | have |
| Completion, loops | active / video length | visits with length | How a reel was watched | have |
| Session | visits chained by gap ≤ setting | — | A sitting | have, gap becomes a setting |
| Pace | visits per active minute | sessions | Skimming speed | have |
| Anatomy | first third vs last third | sessions ≥ 3 min | Drift inside a sitting | have |
| Endings | class of the last visit | sessions | How a sitting stopped | have |
| Returns 5 / 15 / 30 | next session within horizon | covered sessions | A stop that held or not | have |
| Repeats, back | same reel later; previous reel again | visits with reel id | Rewatching | have; `back` new |
| Night share | active in 18–06 | active | Evening weight | have, window becomes a setting |
| Offline window | last end → next first start | nights with both sides | Reel-free night | have |
| Recurring slots | 30-min bins on ≥ 3 and ≥ 30% of recorded days | recorded days | Cue-driven slots | have |
| Concentration | share in the busiest 3 hours | active | Scatter vs habit | have |
| Weekday profile, similarity, drift, substitution, dose lag | R12 | weeks | Across-weeks shape | have, 28 days |
| Baseline band | min–max of previous windows; percentile over the last 12 when available | windows | Where this range sits | percentile new |
| **Passes** | reels that became current but never played ≥ 1 s, counted until the next visit | sessions | Scrolling past vs watching | collector |
| **End cause** | next reel · video ended · closed · left the viewer | visits | Swipe versus finish | collector |
| **Entry route** | feed · direct link · external site, from the referrer category only | sessions | How a sitting began | collector |
| **Playback rate, muted** | max rate seen; active ms while muted | visits | Watching mode | collector |

| **Uptime windows** | worker alive ticks joined when < 20 min apart | — | When the browser was open at all | background |

Coverage rule everywhere, v1's rule kept: a missing denominator, an open follow-up window or a gap the browser did not witness is unavailable, never zero. Returns count only inside uptime; a night whose gap lies mostly outside uptime is marked "browser closed"; percentages appear only with full coverage.

## 4. Measurement changes

- `Visit` gains optional `passes`, `endCause`, `entry`, `rate`, `mutedMs`, `back`. Schema 2, additive. Old visits read as unknown.
- Collector: referrer category at session start; route-change bookkeeping for passes and `back`; `ended` and `pagehide` for end cause; `playbackRate` and `muted` sampled with the gate.
- Session gap, night window and the page the app opens on are settings in extension-origin localStorage, like the theme. The popup and every page recompute.
- Uptime: the worker records alive ticks on startup, on every alarm and on handled messages, at most once a minute, into the `meta` store; pages read them through `uptime:query`.
- Baselines gain a percentile when 12 windows exist. Shown as "p80 of your last 12 weeks", never as a grade.

## 5. Look

- Instrument panel. Dark first. IBM Plex Sans for words, IBM Plex Mono for every numeral so columns never move. 8-px grid. Hairline rules, no cards except the drawer. Glyph beside number, label under.
- Colour is a map: platform hues, teal for sessions, amber for the night window, ink levels for density, grey for data quality. Never a grade.
- Motion: one load sequence per page; numbers count; arcs draw; bars grow; the drawer slides; hover lifts; reduced motion keeps fades only.
- Fluid from 1024 to 2560. The sidebar collapses to icons under 1200.
- Every block declares its own state: ready, loading, empty, unavailable, error with one Retry. A failed block never blanks its neighbours.

## 6. Build, one pass

1. App shell: sidebar, routes, URL state, settings store, keyboard. Delete the history and review pages.
2. Engine: session gap setting, night window setting, percentile baselines, passes and new fields in analysis.
3. Pages, in the order of the table. Platform pages reuse Overview and Runs.
4. Evidence drawer with the visit detail view.
5. Collector: schema 2 fields, with tests on the fake browser. Worker: uptime ticks and `uptime:query`.
6. Popup at 540 × 580: active time and reels first, "Open app", dialogs reuse the drawer rows.
7. Fixtures with the new fields; render tests for every page and drawer.
8. Docs and spec rules R20–R22; then one review.

[Requirements](spec.md) · [Status](tasks.md)
