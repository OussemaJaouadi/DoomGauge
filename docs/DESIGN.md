# Visual rules

Direction: **The Weight Canvas**. Proportional sitting mass (`Weight`) and true daytime rhythm (`24h Clock`) carry the entire story without dashboard card clutter.

## Layout

- **Popup:** `460 × 500`, zero scroll, zero tabs. Header (`Today` + `Weight`/`24h` toggle + date/clock), giant figure + 1-line summary, compact ribbon + selected sitting bar, balanced 2×2 borderless readings, 7-day mini-ribbons, `"Open app →"`.
- **App:** Whisper-quiet top bar (`DoomGauge` · `Today` / `Sittings` / `Trends` / `Settings` · date step + `Quiet` + `Dark/Light`), zero sidebar, zero card borders, zero pill badges. Max width `1200px`.
- **Typography:** Local variable fonts only (`public/fonts/golos-text.woff2` for prose, `public/fonts/spline-sans-mono.woff2` for tabular numerals); zero network font requests.
- **Quiet / Headache lens (`Q`):** Sets `data-quiet="true"` on `:root`, softening saturation peaks and hiding secondary columns for photophobia / low-capacity days.

## Color

- Tokens live exclusively in `src/ui/styles/tokens.css` (matte soot dark `#0b0c0e`, cool overcast silver light `#eceef2`).

| Role | Meaning |
| --- | --- |
| `--watched` / `--skipped` | Settled playback vs. `<3s` fast skips |
| `--pull-watched` / `--pull-skipped` | Deep pulls (`≥15m` or personal `p75` ruler) |
| `--bedtime` | Past personal wind-down cutoff (`Off` or `22:00..04:00`) |
| `--platform-youtube` / `-instagram` / `-facebook` / `-tiktok` | Platform map in Patterns & Sittings |
| `data-quiet="true"` | Desaturated matte slate/ochre overrides for headache days |

- Hand-written SVG charts and hairline borders; zero glow, gradients, or floating shadows.
- Transitions stay 150–300 ms and are disabled under `prefers-reduced-motion`. Nothing animates on its own.

## Copy and states

- Active UI strings live in `src/ui/copy.ts`. Plain factual verbs, zero praise/guilt/scores.
- Missing browser coverage is labeled honestly via `uptime` coverage — never disguised as zero.

[Cognitive preferences](PSYCHOLOGY.md)
