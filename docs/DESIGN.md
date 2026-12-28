# Visual rules

Direction: **strip chart**. The 24-hour strip is the instrument; everything else is a label on it.

## Layout

- Popup: **540 × 580**, no scroll, no tabs. Header, 24-cell hour line, two lead tiles (active time, reels), six tiles, offline line, "Open app". Dialogs on Radix inside the box.
- App: inset panel on the page background; fixed sidebar 248 px with 40 px items, collapsible to a 64 px icon rail with tooltips (trigger in the top bar, `Ctrl+B`); account block at its foot after Kokonut UI's profile dropdown (theme, settings, export, keys); breadcrumb in the top bar; the panel scrolls in a Radix scroll area with a thin rounded thumb, the sidebar never moves; the evidence drawer floats inset on the right, 440 px, non-modal.
- Numerals in IBM Plex Mono (`--font-numbers`), words in IBM Plex Sans; both fall back to system faces, no network fonts.
- History page: toolbar (brand, range, date stepping, theme, the two export buttons); Day shows one tall strip; 7 and 30 days show one 44 px strip per day on a shared scale with a total per row; totals under the strips.
- Numbers right-aligned with tabular figures; widths never jitter.
- Controls ≥ 32 px tall; segmented choices use `aria-pressed`.

## Color

- Tokens: `src/ui/styles/tokens.css`, both themes, the only source.

| Role | Meaning |
| --- | --- |
| `--bg` / `--surface` / `--raised` | Structure |
| `--platform-youtube` / `-instagram` / `-facebook` | The visual map; also chart fills |
| `--run` | Anything about runs: counts, gaps, run markers, arcs |
| `--night` / `--night-tint` | The night window, 18:00 to 06:00, and its band |
| `--accent` | Focus ring, Retry |
| `--danger` | Saving-issue dot only |
| `--ink-1…7` | Density cells, ending classes, placeholder shapes |

- No glow, gradients, shadows or hover effects on passive elements.
- Motion, all in `src/ui/motion.tsx` and the glyphs. One load sequence per page: sections, tiles and rows reveal in order (45 ms apart); numbers count in; arcs draw; bars grow from their base; dots slide to their place; hour cells light left to right. Skeletons hold the layout while records load. Controls respond: hover lifts a tile 1 px and shifts its border, press scales to 0.975, focus shows the ring. Dialogs fade and scale in over 150 ms and their rows stagger 50 ms. Data changes ease over 300 to 550 ms, never jump. `prefers-reduced-motion` removes transform motion and keeps fades.
- Pages are fluid: two columns at phone width, three at tablet, five at desktop for glyph rows; tracks and bars are percentages of their container.
- Text ≥ 4.5:1; controls and focus ≥ 3:1 in both themes.

## Copy and states

- All strings in `src/ui/copy.ts`. Facts, plain verbs, no judgement words, no all-caps labels.
- Loading, empty, error (one Retry) and saving-issue states each have one `Notice` form.
- Unknown is unknown; zero is a valid value.

## Reference

- Approved mockups: canvas "DoomGauge v2 directions", direction C boards; review and popup boards `D-review-full-dark`, `D-popup-lines-dark`, `D-review-day`.

[Cognitive preferences](PSYCHOLOGY.md) · [Requirements](../.spec/doom-gauge-v2/spec.md)
