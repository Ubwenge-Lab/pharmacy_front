# Design system — locked

**Status: LOCKED as of 14 Dec 2026.** Changes to anything below require updating this file and attaching a screenshot in the PR. If a screen does not match this, the screen is wrong — not the system.

---

## 1. Tokens

| Token | Value | Use |
|---|---|---|
| `--color-canvas` | `#FBF8F3` | app background |
| `--color-tile` | `#FFFDF9` | cards, rails, inputs |
| `--color-ink` | `#1B211C` | primary text |
| `--color-muted` | `#5B6670` | secondary text, labels |
| `--color-rule` | `#E6E1D6` | hairlines, borders, dividers |
| `--color-action` | `#1F5D4C` | primary action, links, active nav |
| `--color-action-press` | `#17463A` | pressed / dark panels |
| `--color-wash` | `#EAF2EE` | selected rows, soft chips |
| `--color-accent` | `#B4552D` | warnings, "check" states |
| `--color-amber` | `#8A6A1F` | pending review |
| `#123A31` | deep panel | auth editorial panel only |

**No other colours.** Blue, indigo, purple and default Tailwind palettes are out — a screen using them is a defect (e.g. the doctor prescription page).

## 2. Type

Display: **Fraunces** (400/500). Everything else: **Inter**.

| Role | Size | Weight | Notes |
|---|---|---|---|
| Marketing hero | 52 | 400 | landing only |
| Auth headline | 32 | 400 | one line at 1024 |
| Page title (interior) | 26 | 400 | via `PageHeader` |
| Dashboard title | 24 | 500 | serif greeting |
| Auth card title | 21 | 500 | |
| Card title | 19 | 500 | |
| Body | 14 | 400 | line-height 1.6–1.75 |
| Micro / meta | 12 | 400 | nothing smaller than 12 |
| Label | 12 | 600 | uppercase, tracking 0.08–0.12em |
| Table header | 12 | 600 | uppercase, tracking 0.08–0.12em |

> Owner-confirmed scale: body 14 px, labels and table headers 12 px, touch targets 44 px. The older, smaller sizes in this file are retired. `docs/UI-SYSTEM.md` is the source of truth for type, targets and motion.

Never `font-extrabold`, never `text-4xl font-bold`.

## 3. Space, radius, control height

- Spacing steps: 3 · 6 · 9 · 12 · 14 · 16 · 22 · 44
- Card padding: **16** (compact rows 12)
- Grid gutters: **12–14**
- Radii: control **8**, tile/card **9–12**, pill **999**
- Controls: input **44**, button **36** (44 on touch), sidebar row **44**, table row **44** (see `docs/UI-SYSTEM.md`)
- Shell: sidebar **236** labelled / **64** rail; content `flex-1`

## 4. Components — inventory and rules

### AppShell (`.app-side` / `.app-main`)
236↔64 rail, grouped nav (Overview / Work / Account), identity + sign-out in the footer. Every portal uses it. **No portal gets its own width.**

### PageHeader (`components/shell/PageHeader.tsx`)
Eyebrow · serif title · one sentence · facts strip on a hairline · optional actions.
**Facts live here, never in metric tiles under the header.**

### DashKit (`components/dashboard/DashKit.tsx`)
Greeting, hero figure, work list, dark "next up", right column. Presentational only — pages pass strings, kit never fetches.

### AuthShell (`components/auth/AuthShell.tsx`)
Inset dark panel (404) with kicker + headline + optional scope card; card 322 (360 wide variant); top bar with locale + help; compliance line at the foot. One shell for all seven auth screens.

### DataTable
Hairline header, two-line cells where an identity is involved, compact rows, status as a pill, footer stating `N of N`. Table hugs its rows — it does not stretch to fill height.

### SlideOver drawer
Right-side, 320–360 wide, identity header, facts grid, footer actions. Used for staff, patient, prescription, inventory records.

### OrderWorkbench
Queue 320 · record fluid · inspector 260 on one route; selection in `?order=` / `?rx=`. Below 1024 it collapses list → record with a back control.

### Map frame
Leaflet inside a bordered card with a fixed height (236 rail / 320 full). Basemap **Esri Light Gray**. Never full-bleed behind content. Always a Directions handoff, never a drawn "route".

### States
- **Empty** — names what is missing and offers the action ("No vitals recorded yet… Record a reading →").
- **Loading** — skeleton blocks in `bg-canvas`, never a centred spinner for page content.
- **Error** — one sentence + retry. No stack traces, no "Something went wrong".

### Toasts (specified, not yet implemented everywhere)
Bottom-right, 320 max, tile surface, 3px action-coloured left edge, 4s, dismissible, one at a time per action. Success ≠ error ≠ info.

## 5. Interaction spec (owed — Wave 4)

| State | Rule |
|---|---|
| Hover | background `canvas` on tiles; text `ink`; 120ms |
| Active | `action-press` or 0.98 scale; 80ms |
| Focus | 2px `action` ring at 30% + border `action`; keyboard-visible only |
| Disabled | 50% opacity, no hover, `cursor: not-allowed` |
| Rail collapse | width transition 160ms ease-out |
| Drawer | translate 180ms ease-out, backdrop fade 120ms |
| Tabs/chips | background + text 120ms, no layout shift |

## 6. Content rules

1. **No fabricated data.** Missing = "not recorded". No placeholder zeros, no seeded numbers presented as live, no invented reference numbers or testimonials.
2. **Identity, not credentials.** Names and roles in chrome; an email is not a person.
3. **Only wire actions that have an endpoint.** A dead button is worse than an explained absence.
4. **Quote what is charged.** A delivery quote must equal the order fee.
5. **Claims must be true of the build.** No "Passkey & 2FA" unless it exists.
6. **Every list closes** with "End of … · N of N".

## 7. Do / Don't (from the owner's feedback)

| Do | Don't |
|---|---|
| Open with an editorial header + facts | Open with three coloured KPI tiles |
| Frame the map in a card | Let Leaflet bleed full-width |
| Close lists with a footer | End a list in dead space |
| Show the person's name | Show `owner1` or an email as identity |
| Use wash + action for selection | Use blue or indigo accents |
| Hand directions to the native map | Draw a straight dashed "route" |
| State the fee the order charges | Quote 500 and charge 2,000 |
| Disable what isn't configured, with a reason | Style a dead button as live |

## 8. Change process

1. Propose in a PR with before/after at 1024 and 390.
2. Update this document in the same PR.
3. Only then apply to screens.
