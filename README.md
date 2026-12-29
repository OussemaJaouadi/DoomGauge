# DoomGauge

Local-only Chrome MV3 attention telemetry for **YouTube Shorts**, **Instagram Reels**, and **Facebook Reels**.

Observation without blocking, streaks, scores, accounts, or network requests. Manifest permission budget: **`alarms`** plus the three `www.` hosts only.

## Highlights

- **The Weight Canvas (4 views + 460 × 500 Popup):** proportional sitting mass (`Weight`) and true daytime rhythm (`24h Clock`) with a 6% ghost weekday baseline, 12 px visit Spark-Strip barcodes, Quiet / low-contrast lens (`Q`), and optional 1-tap day markers.
- **Honest Kinematics:** monotonic-clock active-time spans (`activeMs === Σ spans` across laptop sleep), canonical `<3s` fast skips & blur streaks, `≤5m` / `≤15m` rebounds, cross-platform `YT → IG → FB` relay hops, and `tabId`-only tab-switch context (zero URLs or titles ever read).
- **Opt-In Doorway Mirror & Safe Exit:** off by default; closed Shadow DOM modes (`Doorway pulse`, `Counter`, `Edge breath`) plus a real 3-second non-blocking airlock whose **Step out** returns to your previous non-reel tab instead of the algorithmic home feed.
- **Full Data Ownership:** raw visits kept locally forever in IndexedDB (`doomgauge-v2`), idempotent JSON export & import/merge, single-sitting delete, and 1-click `pattern-brief.md` (zero reel IDs) for Obsidian or local LLMs.
- **Automated Boundary Guardrails:** 174 behavioral & architectural fitness tests ([src/architecture.test.ts](src/architecture.test.ts)) running in ~370 ms.

## Run the Extension

```sh
bun install
bun run build
```

1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select `.output/chrome-mv3`.
3. Preview with realistic generated data via `bun run build:fixtures` → load `.output-fixtures/chrome-mv3`.

```sh
bun run test       # 174 unit, behavioral & module-boundary tests
bun run typecheck  # strict TypeScript check
```

## Landing Page (`web/`)

Standalone **TanStack Start 1.0 (Vite 8) + React 19 + Tailwind v4** site in [`web/`](web/) (deploys independently on Vercel via Root Directory `web` + `ignoreCommand`).

```sh
cd web
bun install
bun run dev        # http://localhost:3000
bun run build      # static prerendered output
```

## Docs

- [Architecture](docs/ARCHITECTURE.md) · [Features](docs/FEATURES.md) · [Visual rules](docs/DESIGN.md) · [Cognitive preferences](docs/PSYCHOLOGY.md) · [Stack](docs/STACK.md) · [Standards](docs/STANDARDS.md)
- [0BSD license](LICENSE)
