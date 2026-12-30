# DoomGauge

Local-only MV3 browser extension (Chrome, Firefox, Edge, Safari) for **YouTube Shorts**, **Instagram Reels**, **Facebook Reels**, and **TikTok**.

Observation without blocking, streaks, scores, accounts, or network requests. Manifest permission budget: **`alarms`** plus the four `www.` hosts only.

## Highlights

- **The Weight Canvas (4 views + 460 × 500 Popup):** proportional sitting mass (`Weight`) and true daytime rhythm (`24h Clock`) with a 6% ghost weekday baseline, 12 px visit Spark-Strip barcodes, Quiet / low-contrast lens (`Q`), and optional 1-tap day markers.
- **Honest Kinematics:** monotonic-clock active-time spans (`activeMs === Σ spans` across laptop sleep), canonical `<3s` fast skips & blur streaks, `≤5m` / `≤15m` rebounds, cross-platform `YT → IG → FB → TT` relay hops, and `tabId`-only tab-switch context (zero URLs or titles ever read).
- **Opt-In Doorway Mirror & Safe Exit:** off by default; closed Shadow DOM modes (`Doorway pulse`, `Counter`, `Edge breath`) plus a real 3-second non-blocking airlock whose **Step out** returns to your previous non-reel tab instead of the algorithmic home feed.
- **Full Data Ownership:** raw visits kept locally forever in IndexedDB (`doomgauge-v2`), idempotent JSON export & import/merge, single-sitting delete, and 1-click `pattern-brief.md` (zero reel IDs) for Obsidian or local LLMs.
- **Automated Boundary Guardrails:** 187 behavioral & architectural fitness tests ([src/architecture.test.ts](src/architecture.test.ts)) running in ~500 ms.

## Install (No Build Required)

Download the prebuilt, OS-independent package (Windows, macOS, Linux) from [GitHub Releases](https://github.com/OussemaJaouadi/DoomGauge/releases/latest):

| Browser | Package | How to load |
| --- | --- | --- |
| **Chrome, Brave, Arc, Vivaldi, Opera** | [`doomgauge-chrome.zip`](https://github.com/OussemaJaouadi/DoomGauge/releases/latest/download/doomgauge-chrome.zip) | Unzip → `chrome://extensions` → **Developer mode** → **Load unpacked** |
| **Microsoft Edge** | [`doomgauge-edge.zip`](https://github.com/OussemaJaouadi/DoomGauge/releases/latest/download/doomgauge-edge.zip) | Unzip → `edge://extensions` → **Developer mode** → **Load unpacked** |
| **Firefox 121+, Zen, Floorp, LibreWolf** | [`doomgauge-firefox.xpi`](https://github.com/OussemaJaouadi/DoomGauge/releases/latest/download/doomgauge-firefox.xpi) | `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** (or install `.xpi` in Dev/Nightly/LibreWolf) |
| **Safari (macOS)** | [`doomgauge-safari.zip`](https://github.com/OussemaJaouadi/DoomGauge/releases/latest/download/doomgauge-safari.zip) | Unzip → `xcrun safari-web-extension-converter <folder>` |

## Build From Source

```sh
bun install
bun run build          # Chrome / Chromium (.output/chrome-mv3)
bun run build:firefox  # Firefox MV3 (.output/firefox-mv3)
bun run build:edge     # Microsoft Edge (.output/edge-mv3)
bun run build:safari   # Safari MV3 (.output/safari-mv3)
bun run zip:all        # Zip all 4 browser targets
```

Preview with realistic generated data via `bun run build:fixtures` → load `.output-fixtures/chrome-mv3`.

```sh
bun run test       # 187 unit, behavioral & module-boundary tests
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
