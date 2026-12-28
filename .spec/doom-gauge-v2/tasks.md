# v2 status

[Requirements](spec.md) · [Implementation](design.md)

## Phases

| # | Phase | Status |
| --- | --- | --- |
| 0 | Freeze v1, tooling, spec | done 2026-10-18 |
| 1 | Shared contracts + tests | done 2026-10-18 |
| 2 | Background + storage + tests | done 2026-10-18 |
| 3 | Collector + tests (115 tests, typecheck, live build) | done 2026-10-18; live-site check pending |
| 4 | Design pass | done 2026-10-18; owner chose direction C (strip chart) |
| 5 | UI (popup 420×400, activity page, fixtures build) | built 2026-10-18; 132 tests, typecheck, both builds; visual check pending |
| 6 | Legacy removed and docs rewritten 2026-10-18; live week and version 2.0.0 | pending |
| 7 | Raw visit export and retention forever (R5, R6, R8) | built 2026-10-19; 142 tests, typecheck, both builds; manual check pending |
| 8 | Design pass 2: review page, popup with dialogs, colour map (canvas boards D-*) | approved 2026-10-23 |
| 9 | Analysis module (R12, R13) + tests; `visits:query` range | built 2026-10-23 |
| 10 | Review page (R15) | built 2026-10-23; visual check pending |
| 11 | Popup with tiles and dialogs (R14) | built 2026-10-23; visual check pending |
| 12 | UI layer on Tailwind v4 + shadcn primitives; fluid layout; load sequence and data motion via `motion`; realistic fixtures | built 2026-10-23; visual check pending |
| 13 | Recurrence, returns and repeats, viewing, records, dayparts (R16–R19); previous-range ghost on history strips | built 2026-10-23; 187 tests; visual check pending |
| 14 | Product plan (`product.md`): app shell, uptime, settings, visit shape 2, pages, drawer, popup 540 × 580 (R20–R23) | built 2026-10-25; visual check pending |

## Manual acceptance (owner, real sites, logged in)

- [ ] Feeds, messages, previews count zero on all three sites.
- [ ] Dedicated reel: +1 at playback start; 10 s watched records 10 000 ± 600 ms; zero rejected saves.
- [ ] A → B → A is three visits; two loops are one visit.
- [ ] Pause, seek, throttled network, tab switch, alt-tab, unfocused second window add nothing.
- [ ] Tab closed mid-playback completes within ~5 s; killed worker resumes; browser restart counts no downtime.
- [ ] ≤ 1 save per 2 s during continuous playback.
- [ ] Injected save with extra fields or a two-day-old start is rejected and nothing is stored.
- [ ] Popup and history totals equal rollup rows; theme persists and mirrors; no network.
- [ ] Export range → `doomgauge-rollups-<date>.json` with `rows` equal to the rollup rows; Export all visits → `doomgauge-visits-<date>.json` whose row count equals the `visits` store; both carry `timeZone`.
- [ ] Manifest permissions exactly `["alarms"]`.
- [ ] Popup: six tiles and the offline line match the Runs dialog and the review page for today; each dialog opens, closes with Escape, Close and backdrop, and focus returns to the tile.
- [ ] Review: runs timeline, sleep edge and day view agree with the visit tables; baseline bars appear only after 7 usable days; across-weeks shows shapes until 28 recorded days.
- [ ] No badge, counter or notification anywhere.
- [ ] Review: filters change every section and print in the footer; returns show counts and a percentage only once every run's window has elapsed; a recurring slot needs 3 days and 30% of recorded days; records filter, sort and paginate with 10 / 25 / 50 rows; repeat marks match the same reel id seen earlier in the range.

```sh
bun run test
bun run typecheck
bun run build            # live → .output/chrome-mv3
bun run build:fixtures   # pages with generated data → .output-fixtures/chrome-mv3
```

- Load either folder with Chrome → Extensions → Load unpacked. The fixtures build has no background or collectors, so it only shows the popup and the app.
- App checks: every page opens from the sidebar and from keys 1–7; the URL round-trips through reload and back; the drawer opens from every instrument, returns row, slot, bucket, record and calendar day; Escape closes it; settings change every number; fixtures show entry, end cause, passes, rate and muted facts.
- Assumptions taken for Phase 5 without an owner answer: popup 420×400; quick skips stored but not shown; system font stack (no bundled font, no network fonts).
