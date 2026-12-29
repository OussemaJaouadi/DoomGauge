# Stack

| Layer | Tool |
| --- | --- |
| Commands / tests | Bun, `bun:test` (including automated boundary fitness tests in `src/architecture.test.ts`) |
| Extension build | WXT 0.21 + Vite (Manifest V3, `permissions: ["alarms"]`) |
| UI | React 19 + TypeScript, Tailwind v4, local variable fonts (`Golos Text`, `Spline Sans Mono`) |
| Charts & visuals | Hand-written SVG and CSS flexbox (`WeightRibbon`, `SparkStrip`, `charts.tsx`) |
| Class merging | `clsx` + `tailwind-merge` via `src/ui/lib/cn.ts` |
| Persistence | IndexedDB (`doomgauge-v2`) in background worker; lightweight UI display prefs in extension-origin `localStorage` |
| Test doubles | `fake-indexeddb`; in-repo fake browser for collector & message handler |

- Zero Radix, zero Lucide, zero animation libraries, zero backend, zero network requests.
- Versions and scripts: [package.json](../package.json).
