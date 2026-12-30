# DoomGauge

- Personal Chrome/Firefox/Edge/Safari extension; YouTube Shorts, Instagram Reels, Facebook Reels, TikTok.
- Counts reel visits and focused active time per platform and local day. Local only. Observation, not control.

## How to work (spec-driven)
- `.spec/doom-gauge-v2/`: the contract. `spec.md` rules, `design.md` layout and data, `tasks.md` status and manual checks.
- Rules first, then code, then tests. Do not implement what the spec does not say.
- Commit only after the owner's manual testing and explicit approval.
- Docs: short bullets and tables; each rule once; history belongs in Git.

## Code layout
- Group by feature: `src/shared` (boundary contracts), `src/collector`, `src/background`, `src/ui`, `src/entrypoints`. No `types/`, `utils/` or `config/` folders.
- A file is named by what it does, one responsibility, about 200 lines or fewer. Types live with their owner; only shapes that cross a process boundary live in `src/shared`.
- One shape per concept: `Visit` (plus background-only `StoredVisit`) and `DayRollup`.
- Constants next to their single user; contract constants in the shared file that owns the contract.
- Strings only in `src/ui/copy.ts`; formatting only in `src/ui/format.ts`; colours, sizes and radii only in `src/ui/styles/tokens.css` (Tailwind reads them through `app.css`); charts are hand-written SVG.
- Styling is Tailwind utilities in the component; no other stylesheet. Primitives (button, dialog, tooltip, toggle group, table) are shadcn sources copied into `src/ui/components/` on Radix; `src/ui/lib/cn.ts` merges classes. Pattern libraries are read, never installed.
- Every control has hover, press and focus states and a 100–300 ms transition that `motion-reduce` disables. Nothing moves on its own.
- Fixtures reachable only through the `#activity` build alias; live code never imports them.
- Tests are colocated `*.test.ts`. Timer, outbox and save tests keep their fractional-clock and failure-isolation cases.
- Hygiene: `docs/STANDARDS.md`.

## Docs
- docs/STANDARDS.md    — code hygiene and architecture rules
- docs/ARCHITECTURE.md — processes, data flow, storage
- docs/DESIGN.md       — visual rules and tokens
- docs/FEATURES.md     — what is in, what is out
- docs/PSYCHOLOGY.md   — cognitive preferences and interpretation limits
- docs/STACK.md        — tooling and dependencies

## Commit convention
| Icon | Type | When |
| --- | --- | --- |
| 💡 | `feat` | new functionality |
| ✨ | `ui` | popup / history page / visual polish |
| 🐛 | `fix` | bug fix |
| ♻️ | `refactor` | restructure, no behavior change |
| ✅ | `test` | tests |
| 🔧 | `setup` | tooling, deps, config |
| 🔒 | `security` | permissions, privacy |
| ⚡ | `perf` | speed/memory |
| 🏗️ | `build` | WXT/build setup |
| 📝 | `docs` | specs, README, repo meta |

- Format: `<icon> <type>: <short present-tense summary>`.

## Run / test (bun)
- dev: `bun run dev` (live) · `bun run dev:fixtures` (pages with generated data)
- build: `bun run build` → `.output/chrome-mv3` · `bun run build:fixtures` → `.output-fixtures/chrome-mv3`
- test: `bun run test` · typecheck: `bun run typecheck`
