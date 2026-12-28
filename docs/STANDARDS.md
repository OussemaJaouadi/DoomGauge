# Engineering standards

> A human reads this code first. Flat structure, plain names, one way to do each thing.

## 1. Layout

| Folder | Holds | Never holds |
| --- | --- | --- |
| `src/shared` | Shapes and rules that cross a process boundary: `Visit`, `DayRollup`, messages, platforms, local time | UI or DOM code |
| `src/collector` | Content-script code: detector, visit timer, outbox, collector loop | Storage |
| `src/background` | Service-worker code: database, save, rollups, maintenance, reads, message handling | DOM code |
| `src/ui` | React components, hook, formatters, copy, theme, export, styles | Direct IndexedDB or `chrome.tabs` beyond opening the history page |
| `src/entrypoints` | WXT wiring only | Logic |

- Name a file by what it does (`saveVisit.ts`, `visitTimer.ts`), not by a pattern (`service.ts`, `client.ts`).
- One responsibility per file, about 200 lines or fewer; no file under 20 lines except entrypoints.
- Types sit with the code that owns them. Only boundary shapes go in `src/shared`.
- Constants sit next to their single user. A constant that defines a contract sits in the shared file owning that contract.

## 2. One shape per concept

- A viewed reel is a `Visit`; the background wraps it as `StoredVisit`; the UI reads `DayRollup`. No parallel "preview", "mock" or "indexed" variants.
- Every message payload is copied field by field through `parseVisit` or `parseQueryRequest`. Unknown fields never reach storage.
- The measurement invariant is exact: `activeMs === Σ(span.to − span.from)`, integers only, one clock domain.

## 3. UI

- Strings only in `src/ui/copy.ts`. Formatting only in `src/ui/format.ts`. Colours, sizes, spacing and radii only in `src/ui/styles/tokens.css`; `src/ui/styles/app.css` maps them into Tailwind and holds nothing else.
- Styling is Tailwind utilities written in the component. No component stylesheets, no inline `style` except computed positions and sizes.
- Primitives live in `src/ui/components/` as shadcn sources on Radix: button, dialog, tooltip, toggle group, table. Add one only when a page needs it; never install a component library.
- Glyphs and charts are hand-written SVG or positioned HTML that scale with their container. No chart library.
- Every control shows hover, press and focus; transitions are 100–300 ms and off under `prefers-reduced-motion`. Nothing animates without a user action or a data change.
- Real controls: `<button>`, `<a href>`, Radix toggle groups for segmented choices, `role="img"` with a label on every chart.
- Fixtures are reached only through the `#activity` alias. Live code never imports them. Fixture data must look like a real week: bursts, skips, loops, hops, rebounds, nights.

## 4. Readability

1. Brace every `if`, `else`, `for`, `while`.
2. One operation per line; name multi-clause conditions.
3. `import type` for types. Imports ordered: libraries, then project files; no section-header comments.
4. Comments explain why, at the top of a file or above a rule that is not obvious. No narration.

## 5. Tests

- Colocated `*.test.ts`, run with `bun test` from `src/`.
- Behaviour over implementation: fake clocks, fake DOM, fake-indexeddb, scripted background replies.
- Regression cases that must never be removed: fractional monotonic clock in `visitTimer.test.ts`; permanent-rejection isolation in `outbox.test.ts`; rollups equal a rebuild in `saveVisit.test.ts`.

## 6. Done means

- `bun run test`, `bun run typecheck`, `bun run build` and `bun run build:fixtures` pass.
- The owner has checked it in Chrome. Then, and only then, a commit.
