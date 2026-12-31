# DESIGN.md — E-Vuze

The design system, as a file. Read this before any UI work. It describes how the product should
look and feel; `AGENTS.md` describes how to build it.

**Direction:** Apothecary. Warm paper, ink, one deep green for action, clay for alert. Editorial
serif for figures and titles, sans for everything else. Hairlines instead of cards-and-shadows.

**Layout:** Bento for dashboards (unequal tiles, one inverted tile). Feed for patient screens.
Workbench and split-record for staff. Never a uniform grid of equal cards.

---

## Where the tokens live

`src/app/globals.css`, inside `@theme` (Tailwind 4). Tokens generate utilities:
`bg-canvas`, `bg-tile`, `text-ink`, `text-muted`, `border-rule`, `bg-action`, `text-alert`,
`rounded-tile`, `rounded-control`, `font-display`.

The legacy `--color-brand-navy` / `--color-brand-teal` tokens are **kept on purpose** so unmigrated
screens keep rendering. Migration is per screen, not global — do not change `body` colours.

## Palette

| Role | Token | Value | Contrast |
|---|---|---|---|
| Page canvas | `canvas` | `#FBF8F3` | — |
| Tile / card | `tile` | `#FFFDF9` | — |
| Text | `ink` | `#1B211C` | 15.2:1 on canvas |
| Secondary text | `muted` | `#6B6A62` | 5.4:1 on canvas |
| Hairline | `rule` | `#E4DCCD` | decorative |
| Control border | `rule-strong` | `#D3C8B4` | 2.6:1 — pair with a label, never alone |
| Action | `action` | `#1F5D4C` | 7.4:1 on canvas |
| Action pressed | `action-press` | `#0F3A2E` | — |
| Positive | `positive` | `#1F5D4C` | 7.4:1 |
| Alert | `alert` | `#A33B2A` | 6.4:1 |
| Accent | `accent` | `#B4552D` | **3.4:1 — never body text on light.** Rules, chart series, tags, or text on the dark tile only |

## Type

Fraunces (`font-display`) for figures, tile titles and page headings; Inter (`font-sans`) for UI
copy, labels, tables and body. 400 and 650 only — no 800, no letter-spaced all-caps except 12px
labels. (Sizes: body 14px, labels 12px; `docs/UI-SYSTEM.md` is the source of truth.)

| Use | Size |
|---|---|
| Hero figure | 38–44px, `-0.025em` |
| Page title | 21–24px |
| Tile title | 15–17px |
| Body | 13–13.5px (staff) · 14px (patient) |
| Meta | 10.5–12.5px |

All numbers: `tabular-nums`. Money: `412,600 RWF` — never `412K`. Dates: `10 Dec 2026`.

## Density

One attribute, two scales. Patient surfaces are built for a thumb; staff for a mouse.

| | Staff | Patient |
|---|---|---|
| Control height | 32px | 44px |
| Row padding | 8–9px | 16px |
| Body | 13–13.5px | 14px |
| Min touch target | 32px | 44px (24px absolute floor) |

## Shape and depth

Radius: `tile` 9px, `control` 2px, pills 999px. **No shadows on tiles** — hairlines only. The one
permitted shadow is on overlays (dialog, dropdown, toast) and the sticky summary.

## Components

`src/components/ui` — six primitives, deliberately small:

- `Button` — `primary | secondary | quiet | danger`, `sm | md`, `loading`, disabled
- `Input` + `Field` — label, hint, error, and the aria wiring done for you
- `Tag` — `neutral | positive | alert | action`
- `Panel` + `PanelHeader` + `PanelBody`
- `Tabs` — controlled, `role="tablist"`, roving tabIndex
- `Table` + `Th` + `Tr` + `Td`

Next to add, only when a real screen needs them: Dialog, Drawer, Toast, Pagination, Select,
DateField, FileUpload, EmptyState, Skeleton, Stepper.

## States — a screen is not done until all six exist

| State | Requirement |
|---|---|
| Empty | says what to do next, with the action |
| Loading | skeleton in the shape of the content; never a full-page spinner |
| Error | inline, human, with the fix. No raw stack, no `i18n.key` |
| Blocked | the reason sits next to the disabled action |
| Partial | some items failed; name which, keep the rest |
| Offline | visible banner; cached data labelled as cached |

## Motion

Tiles rise 8px and fade over 420ms with a 60ms stagger, once on load. The hero figure counts up
over 700ms, once. Charts draw over 900ms, once. Hover is a background tint at 120ms; press is 1px
down at 90ms; focus rings are instant. Nothing loops, parallaxes, bounces or scroll-jacks. All of it
is disabled under `prefers-reduced-motion`.

## Accessibility floor

44px targets on patient surfaces (24px absolute minimum), visible 2px focus ring at 2px offset,
4.5:1 text and 3:1 control boundaries, one `h1` per page, sequential headings, labelled controls,
skip link, no horizontal scroll at 320px.

## Do not

Gradients, glass, shadows on tiles, equal-sized card grids, decorative numbering (`01`/`02`),
emoji as iconography, pie charts, stock photography, fake metrics, and any number that is not real.
Strike-through is not a "done" state — a line through text reads as cancelled.
