## What this is

The design-system rollout across the web app, in three waves, merged into one branch for review.

Before this, the product was 117 screens each with its own colours, radii, spacing and status vocabulary — seven different greens for "good", eleven-column tables on a 390px phone, and screens that stated things the data did not support.

## Why

Three problems, in order of how much they cost:

1. **Nothing was reusable.** Every screen re-implemented buttons, tables, empty states and dialogs. A fix in one screen never reached the other sixteen that had the same bug.
2. **The layout was written for a desktop that most users never see.** Pharmacy and patient screens are used on phones; they were laid out as 11-column tables and 8-stat dashboards.
3. **Several screens stated things that were not true.** A fabricated prescription with a fake clinic, dosing and signature. An analytics page that merged 78,000 RWF of mock revenue into real data. A "0 items" claim on an order list that carries no line items. Support tickets reported as created when the endpoint 404'd. A password form that accepted passwords the API would reject.

## What changed

### Foundation (`feat/design-system`)

- `DESIGN.md` — the layout archetypes, palette, type scale, motion, and the rules for when a screen may use which pattern.
- `src/styles/tokens.css` — opt-in tokens (`canvas`, `tile`, `ink`, `muted`, `rule`, `action`, `clay`, `wash`), so unmigrated screens keep rendering while the migration runs.
- Twelve primitives: `Button`, `Input`, `Textarea`, `Field`, `Panel`, `Tag`, `Tabs`, `Table`, `Dialog`, `Drawer`, `EmptyState`, `Pagination`, `Kpi` (+ `Sparkline`, `BarSeries`). No new dependencies — `cn` is nine lines.
- Super-admin: 10 screens on the system, 0 legacy classes.

### Wave 2 — pharmacy (`feat/wave2-pharmacy`)

14 screens. Inventory rebuilt around the stock decision (11 columns to 6, attention first). Order detail rebuilt with a real stepper and a rejection reason. Analytics stripped of mock data — it now reports one honest window instead of a fabricated 12-month trend. Patients screen: the invented prescription document replaced with an honest "no scan attached" panel. Support moved out of a floating bubble that covered the "Log out" control.

### Wave 3 — patient (`feat/wave3-patient`)

11 screens plus the shell. Along the way:

- `COMPLETED` was missing from the order status union, so it fell through to the raw enum.
- Every order claimed "0 items" — the list endpoint carries no line items, so the count was unknown, not zero.
- Pharmacy detail called `med.category.toLowerCase()` unguarded; one medication without a category blanked the whole list.
- Checkout read the prescription upload URL off the top level of a wrapped response, creating prescriptions with no file; and pushed `/patient/orders/undefined` after a successful order, with the cart already cleared.
- `Dialog` is now portalled to `<body>` — mounted inside a blurred header it rendered 465px above the viewport, open and invisible.
- Support tickets that failed no longer report a fabricated pending reference.

## Verification

- `tsc --noEmit` clean on all three branches and after both merges.
- Every screen visited at 390px with a real session against the local API; screenshots in `pharmacy_front-design/prototype/shots`.
- Known gaps, stated rather than hidden: staff (10 screens) is untouched, `pharmacy/inventory/add` and `pharmacy/patients` still carry legacy classes, and three screens were typechecked but never seen rendered — patient `orders/[id]`, pharmacy `map` after the stat-pill trim, and `inventory/add`.

## Merge order

`feat/design-system` → `feat/wave2-pharmacy` → `feat/wave3-patient` (this branch contains all three).
