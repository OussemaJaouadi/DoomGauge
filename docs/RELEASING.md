# CI, PRs & Releases

Short rules so CI stays fast, landing patches stay independent, and releases stay intentional.

## What triggers on each change

| Change | GitHub CI (`ci.yml`) | Vercel (`web/`) | GitHub Release |
| --- | --- | --- | --- |
| Docs / Markdown / specs only | Skipped (0 runners) | Skipped (`ignoreCommand`) | None |
| Landing only (`web/**`) | `web-check` only (Linux, ~20s) | Auto-deploys on `main` | **Never** |
| Extension PR (`src/**`) | `ext-check` (Linux: typecheck, JUnit tests, Chrome + Firefox smoke build) | Skipped | None |
| Extension PR with `cross-os` label | `ext-check` + macOS + Windows tests | Skipped | None |
| Extension merge to `main` | `ext-check` + macOS + Windows + uploads 4 browser zips as CI artifacts | Skipped | None (until tagged) |
| Release (`workflow_dispatch` or `v*` tag) | `release.yml` (version parity + permissions check + 4 zips + `.xpi` + `SHA256SUMS.txt`) | Unchanged | Published (or Draft) |

## Branch protection on `main`
- Require **only one** status check: **`CI Gate`**. It passes automatically when all triggered jobs pass (and handles skipped jobs on docs-only or web-only PRs cleanly).

## When to cut a release (and when NOT to)
- **Landing patch (`web/` copy, styles, screenshots):** merge to `main`. Vercel deploys automatically. **Do not bump `package.json` or create a tag.**
- **Extension patch (`v1.0.x`):** collector fix, browser compatibility fix, UI bugfix.
- **Extension minor (`v1.x.0`):** new platform (e.g. TikTok), new user-facing mode or BI chart.
- **How to release safely:**
  1. Bump `"version"` in `package.json`, commit, and merge to `main`.
  2. Prefer **Actions → Release → Run workflow** with `tag: v1.x.y` and `draft: true` — inspect the generated notes & assets, then click **Publish release** (or push `git tag v1.x.y && git push origin v1.x.y` to publish directly).
  3. `release.yml` blocks mismatched versions (`tag !== v${package.json.version}`) and unexpected manifest permissions automatically.
