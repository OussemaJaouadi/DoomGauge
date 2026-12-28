# Stack

| Layer | Tool |
| --- | --- |
| Commands / tests | Bun, `bun:test` |
| Extension build | WXT 0.21 + Vite |
| UI | React 19 + TypeScript, Tailwind v4, shadcn primitives on Radix (`radix-ui`), `tw-animate-css` |
| Charts | Hand-written SVG |
| Icons | Lucide, if needed |
| Class merging | `clsx` + `tailwind-merge` via `src/ui/lib/cn.ts`; `class-variance-authority` for button variants |
| Persistence | IndexedDB, background only; theme in extension-origin localStorage |
| Test doubles | fake-indexeddb; in-repo fake browser for the collector |

- Versions and scripts: [package.json](../package.json).
- No backend, no network requests, no network fonts.
