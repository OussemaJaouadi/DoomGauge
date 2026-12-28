# DoomGauge

- Counts reel visits and focused active time per platform and day.
- YouTube Shorts · Instagram Reels · Facebook Reels.
- Personal Chrome extension. Local data, no account, no network. Permissions: `alarms` plus the three `www.` hosts.

## Run

```sh
bun install
cp .env.example .env.local
bun run dev
```

- Chrome → Extensions → **Load unpacked** → `.output/chrome-mv3-dev`.
- Release build: `bun run build`, then load `.output/chrome-mv3`.

| `WXT_DATA_MODE` | Builds | Data |
| --- | --- | --- |
| `live` (default) | Worker, three collectors, popup, app | Local records |
| `fixtures` | Popup and app only, into `.output-fixtures/` | Generated |

- Env changed? Restart WXT. Extension reloaded? Refresh platform tabs.
- Checks: `bun run test` · `bun run typecheck`.

## Read next

- **Understand:** [Architecture](docs/ARCHITECTURE.md) · [Features](docs/FEATURES.md).
- **Build:** [Requirements](.spec/doom-gauge-v2/spec.md) · [Design](.spec/doom-gauge-v2/design.md) · [Visual rules](docs/DESIGN.md).
- **Validate:** [Status and manual checks](.spec/doom-gauge-v2/tasks.md).
- [0BSD license](LICENSE).
