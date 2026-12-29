# Base UI (`@base-ui/react`) — Live Reference

- Source: https://base-ui.com
- Install: `bun add @base-ui/react`
- Subpath imports:
  - `@base-ui/react/tabs` (`Tabs.Root`, `Tabs.List`, `Tabs.Tab`, `Tabs.Panel`)
  - `@base-ui/react/collapsible` (`Collapsible.Root`, `Collapsible.Trigger`, `Collapsible.Panel`)
  - `@base-ui/react/popover` (`Popover.Root`, `Popover.Trigger`, `Popover.Portal`, `Popover.Positioner`, `Popover.Popup`)
- Styling: completely unstyled; style with Tailwind v4 classes + data attributes (`data-[active]`, `data-[open]`, `data-[starting-style]`, `data-[ending-style]`).
- Usage in `web/`:
  - `Tabs` for `Weight ↔ 24h Clock` ribbon switcher and the live `Doorway Mirror` simulator (`Doorway pulse` / `Counter` / `Edge breath` / `3s Airlock`).
  - `Collapsible` (with `hiddenUntilFound`) for the 4 Engineering Decision deep-dives — zero modals, full Ctrl+F discoverability.
  - `Popover` for the live `manifest.json` minimal-permission inspector.
