# Interior (`interior.dev`) — Live Reference

- Source: https://www.interior.dev
- Install pattern: copy-paste single-file components + `bun add motion` (MIT, free).
- Components adapted for `web/`:
  - `CopyButton` (`https://www.interior.dev/docs/copy-button`): width-locked zero-jump copy-to-clipboard button swapping label/icon cleanly and reverting after 2s (used for install commands and `pattern-brief.md` copy).
  - `SliderDetents` (`https://www.interior.dev/docs/slider-detents`): hairline detent track with snap ticks and mono readout (used for the live DSPS wind-down cutoff scrubber `Off · 22:00 .. 04:00` that updates the Weight Ribbon and spillover calculations in real time).
  - `Live Activity` / `Value Flash` timing discipline: quiet state-driven transitions, zero ambient loops, strict `prefers-reduced-motion` respect.
