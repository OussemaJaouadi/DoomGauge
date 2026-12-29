# Motion Primitives — Live Reference

- Source: https://motion-primitives.com
- Install pattern: copy-paste single-file components + `bun add motion` (wrapped in `<LazyMotion features={domAnimation}>` + `<MotionConfig reducedMotion="user">`).
- Components adapted for `web/`:
  - `SlidingNumber`: odometer-style vertical digit roll for tabular duration & count readouts when switching day scenarios or scrubbing wind-down detents.
  - `TextMorph`: character-level shared-layout morphing for the live 1-line daily summary and Quiet-mode status labels without layout shift.
  - `AnimatedBackground` (`layoutId` spring underline): smooth active indicator across the `Weight ↔ 24h Clock` and Doorway Mirror mode tabs.
