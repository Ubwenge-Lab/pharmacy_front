# UI system: tokens, 60/30/10, motion

Companion to `DESIGN-SYSTEM.md` (locked palette) and `src/DESIGN_TOKENS.md`. Where the type sizes here differ from the older table in `DESIGN-SYSTEM.md`, this file wins: body text is at least 14 px and nothing is smaller than 12 px.

## 1. Colour ratio: 60 / 30 / 10

| Share | Family | Tokens (Tailwind utility) | Use |
|---|---|---|---|
| ~60% | Cream | `canvas` #FBF8F3, `tile` #FFFDF9, `rule` #E6E1D6 | page background, cards, tables, inputs, dividers |
| ~30% | Green | `action` #1F5D4C, `action-press` #17463A, `wash` #EAF2EE, `forest` #0F2A22 | primary actions, links, selected rows, active nav, dark hero panels |
| ~10% | Accents | `brass` #B08A3E, `accent` #B4552D / `alert` #A33B2A, `amber` #8A6A1F | brass: hairlines, dots, active indicators, small highlights. Terracotta: warnings and errors only. Amber: caution |

Text: `ink` #1B211C, `muted` #5B6670. Brass is never body text. For terracotta text on a light background use `alert` (#A33B2A), not `accent`. No blue, indigo, purple or pink anywhere, including charts (use greens, brass, neutral; status colours stay green / amber / terracotta).

Contrast is checked on the final tokens: `npm run audit:contrast` (AA 4.5:1 for every text pair we use). Leftover colours: `npm run audit:colors` fails on blue / indigo / purple / pink classes and on hex / rgb literals in the cold hue band. Both are plain Node scripts: no network, no CI needed.

## 2. Type and targets

Fraunces for headings (`font-display`), Inter for everything else. Body 14 px, labels / chips / table headers 12 px (uppercase labels use tracking 0.08 to 0.12em), page title 26 px (30 px from `sm`). Touch targets are at least 44 px (`min-h-11`; 48 px on the counter POS). The small `Button` size is 36 px on mouse and 44 px on touch (`pointer-coarse:`).

## 3. Primitives (`src/components/ui`)

| Primitive | Notes |
|---|---|
| `Button` | variants primary (fill-sweep on hover), secondary, quiet, danger, inverse; press scale 0.98; `loading` |
| `Panel` | `interactive` = hover lift + brass spotlight; `sweep` = gradient-sweep border |
| `Tag` | tones neutral, positive, caution, alert, brass, action |
| Native `<select>` | Styled once in `globals.css` ("Shared select"): tile surface, `field` border (3:1), 8 px radius, 44 px tall, 14 px text, muted chevron, green focus ring. No per-page class needed; a page's own utilities still set width and spacing. |
| `Input`, `Textarea`, `Field` | 44 px, green focus ring, `role="alert"` errors |
| `Tabs` | arrow / Home / End keys, brass underline slides in |
| `Table`, `DataTable` | below 768 px rows become stacked cards (cells carry `data-label`); sortable headers, keyboard rows, empty state with action |
| `Dialog`, `Drawer`, `SlideOver` | pop / slide in, Escape closes, focus returns |
| `Skeleton`, `SkeletonRows`, `SkeletonCards` | shimmer placeholders, use instead of spinners for lists |
| `EmptyState` | title, plain sentence, one helpful action |
| `Progress`, `StickyActions` | progress bar with ARIA; sticky action bar for long forms |
| `PageHeader` (`components/shell`) | brass eyebrow hairline + Fraunces title + muted lede + facts strip |

CSS building blocks live in `src/app/motion.css`: `.ev-card`, `.ev-fill`, `.ev-rise`, `.ev-stagger`, `.ev-eyebrow`, `.ev-skel`, `.ev-sweep`, `.ev-table`, `.ev-tabs`, `.ev-sticky-bar`, `.ev-page`.

## 4. Motion rules

1. 150 to 300 ms, ease-out (`--ease-out`). Press 150 ms, hover 200 ms, reveals 280 ms with 45 ms stagger (max 6 steps).
2. Purposeful only: reveal on mount, feedback on press / hover, route change, state change. No looping decoration (the only loop is the skeleton shimmer and the hover-only sweep border).
3. Never blocks work: no animation delays input, nothing waits for an animation to end, shells (sidebar, top bar) never animate on navigation, only the page body eases in (`.ev-page`, keyed by pathname in `AppShell`).
4. Pointer effects (card spotlight, magnetic pull via `data-magnet`) run only on fine pointers (`MotionRoot`), rAF-throttled and passive.
5. Fully off under `prefers-reduced-motion: reduce`: the global rule in `motion.css` zeroes animation / transition durations, hides spotlight and sweep, and `useReveal` never hides anything.
6. Scroll reveal: `const ref = useReveal(); <div ref={ref}>…children…</div>`. Content is only hidden after the hook runs in the browser and only if it is below the fold, so SSR and no-JS stay fully visible.

## 5. Do / don't

Do: use tokens (`bg-tile`, `text-muted`, `border-rule`), `Button` / `Panel` / `Tag`, a skeleton for lists, an empty state with an action, a visible focus ring, a sticky action bar on long forms, `text-alert` for error text.
Don't: write brand hex in JSX, add blue / indigo / purple / pink, use brass for text, use `text-accent` for small text on light backgrounds, animate layout (width / height / top), add a spinner where the shape is known, name a payment provider (cash only). The counter till offers Cash only (`POS_PAYMENT_METHODS` in `src/lib/payments.ts`); patient online-payment screens are behind `ONLINE_PAYMENTS_ENABLED` (env `NEXT_PUBLIC_ENABLE_ONLINE_PAYMENTS`, default off); old orders and receipts with other method values still render through `paymentMethodLabel` / `posMethodLabel`.

## 6. Video visit (telemedicine room)

- One shared room component (`components/consultation/ConsultationRoom`) serves `/hospital/consultation/[id]` (doctor, with the consultation file) and `/patient/consultation/[id]` (patient, no clinical side panel).
- Flow: load room, device check (mic/camera/audio-only switches, slow-network suggestion), fresh room + token on every join, IFrame API from `meet.jit.si` or `8x8.vc/<appId>`.
- Window: a countdown (local time, UTC in the tooltip and in small text) that opens the room by itself; closed, signed-out and offline states are plain cards with one next step.
- Lobby: the doctor's client turns on the waiting room and answers knocks from an in-app Admit / Deny bar; the patient sees "Waiting for your doctor to let you in". If the service refuses, the doctor gets a calm note and the call carries on.
- No record, livestream, invite or security buttons; a brass-dot notice says the call is not recorded. Leave call (confirmed) is separate from Complete consultation.
- Audio only is a switch before and during the call; the choice is kept for the session only.

## 7. Public landing page (`/`)

Files: `src/app/LandingClient.tsx`, `src/app/landing.css` (scoped under `.lv`), `src/components/landing/*`, `src/hooks/useScrollReveal.ts`, `src/hooks/useCountUp.ts`. All copy is in `landing.*` in the en / fr / rw dictionaries. The header and footer live in `src/components/landing/SiteChrome.tsx` and are shared with `LegalShell` (privacy and terms); the old `.lp-*` CSS has been removed.

- Body copy is 16 px or more here (the app is 14 px), labels 12 px or more, targets 44 px or more.
- Scroll reveals, the steps line and the dark chapter wipe use CSS scroll timelines (`animation-timeline: view()`) inside `@supports`. Where unsupported, `useScrollReveal` releases `.lv-r` blocks with one IntersectionObserver. Scroll motion uses transform and clip-path only (never text opacity) so contrast and CLS are unaffected.
- Lenis smooth scroll (`SmoothScroll`) loads lazily on this page only: width >= 1024 px, fine pointer, motion allowed. Everything else scrolls natively.
- The find scene shows sample data only (labelled "Example data"): a lowest-price panel whose price counts up once on reveal (`CountUp`, final value on the server and under reduced motion), a comparison line and three sample rows. No real pharmacy is named. The facts strip is a static "what you get" row with real figures only (3 languages, 3 portals, 15 km).
- Status chips are only Beta / In development / Planned. Nothing is marked Live. Cash only; no payment provider is named.
