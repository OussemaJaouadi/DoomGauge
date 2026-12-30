# Features

| Area | Shipped | Out, never planned |
| --- | --- | --- |
| Collection | Dedicated reel viewers on YouTube Shorts, Instagram Reels, Facebook Reels, and TikTok (`/@user/video/<id>` plus vertical `/`, `/foryou`, `/following`, `/friends` feeds); focused playback only; one monotonic clock domain | Non-reel feeds, messages, live streams, profiles, X/Reddit |
| Kinematics & context | Canonical `<3s` fast skips, `passes`, `back`, SPA `entry`, `endCause`, `rate`, `mutedMs` (incl. `volume === 0`), video `loops` & `seeks`, opaque zero-URL tab `switchBurst` & `returnedSameTab`, unified cross-platform sitting spine | URL/title logging, `tabs`/`history` permissions, content scraping |
| In-moment Reel Mirror | Strictly opt-in (off by default) closed Shadow DOM: **Doorway pulse** (seam-only 2.8s pulse on fast-skip streaks, app hops, short rebounds), **Counter**, or **Edge breath** + real 3s non-blocking airlock + **Safe Exit Ramp** (previous tab / close tab / blank — never home feed) + opt-in quiet toolbar cue | Hard blockers, passcodes, forced locks, nagging |
| Popup, 460 × 500 | Today figure + 1-line summary, Weight ↔ 24h Clock ribbon, balanced 2×2 readings (breaks vs. pulls, settled vs. `<3s` fast skips, `≤5m`/`≤15m` stutters & recovery gap, DSPS sleep edge), 7-day mini stack with day markers, Open app | Scores, streaks, limits, goals, guilt badges |
| App (4 calm views) | **Today** (Weight ↔ 24h Clock ribbon, 6% Ghost Weekday Baseline, 12px Spark-Strip, behavioral signature, optional 1-tap Day Markers, Quiet/Headache lens `Q`), **Sittings** (chronological log, Spark-Strip, kinematic detail, single-sitting delete), **Trends** (weekday rhythm, platform shares, circadian drift, witnessed browser coverage, 14d `pattern-brief.md`), **Settings** (single-source DSPS wind-down `Off`/`22:00..04:00`, sitting gap, Living Ruler `p75`, Mirror controls, backup/import). Global shortcut `Alt+Shift+D` | Multi-level SaaS sidebars, fake Account cards, clinical/mood diagnosis |
| Data ownership | Raw visits kept forever in IndexedDB `doomgauge-v2`; idempotent JSON Export & Import/Merge; `navigator.storage.persist()`; 1-click `pattern-brief.md` (zero `reelId`s, zero network) for Obsidian or local LLMs | Cloud sync, accounts, telemetry, in-app AI |
| Theme & Accessibility | System / Light / Dark + Quiet/Headache lens (`Q`), local variable fonts only, `motion-reduce` respected | Network fonts, flashing alerts |
| Development | `fixtures` build with generated data via `#activity` alias, separate `.output-fixtures` folder | Dev previews inside the live build |

- Observation, not control. Local only. Facts only.
