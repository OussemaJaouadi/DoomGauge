# Paper Shaders (`@paper-design/shaders-react`)

- **Installed:** `@paper-design/shaders-react@0.0.84` (pinned Apache-2.0 WebGL2)
- **Install command:** `cd web && bun add @paper-design/shaders-react`
- **Where used:** `web/src/components/MirrorLab.tsx` — `<GrainGradient />` renders the atmospheric cinema reel canvas inside the Desktop Chrome Mirror simulator (max 1 active WebGL2 canvas on page).
- **Props used:**
  - `colorBack`: base hex (`#0d111a` / `#130f1e`)
  - `colors`: 4-stop palette shifting subtly between YouTube Shorts and Instagram Reels
  - `softness`, `intensity`, `noise`, `shape="corners"`
  - `speed`: `0` when `prefers-reduced-motion: reduce`, paused by user toggle, or off-screen via `IntersectionObserver`; `0.24` when active
- **SSR & fallback discipline:** Client-mounted after hydration over a matching CSS `radial-gradient` fallback so SSR prerender and non-WebGL contexts never flash or fail.
