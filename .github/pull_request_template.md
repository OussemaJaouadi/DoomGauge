## Summary
- 

## Scope
- [ ] Extension (`src/`, `wxt.config.ts`)
- [ ] Landing page (`web/`)
- [ ] Docs / CI only

## Pre-merge Checks
- [ ] `bun run typecheck && bun run test` passes (if extension touched)
- [ ] `cd web && bun run typecheck && bun run build` passes (if landing touched)
- [ ] `manifest.json` permissions unchanged (or justified & documented)
- [ ] Manual browser check done if `src/collector/` or `src/entrypoints/` changed
- [ ] No version bump in `package.json` unless cutting a release
