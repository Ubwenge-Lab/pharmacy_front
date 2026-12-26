# Design rollout — coverage

Tier A = bespoke layout on the shared system.
Tier B = token pass (type, colour, control language) — no structural rewrite.
Tier C = untouched.

| Area | Screens | Tier | Evidence |
|---|---|---|---|
| Patient app | dashboard, find, search, orders, cart, profile, notifications | A | 236↔64 rail, name in the top bar, editorial header + facts strip |
| Shells and navigation | hospital, staff, pharmacy, patient, branch, admin | A | 236↔64 rail, grouped nav, identity footer |
| Dashboards | doctor, nurse, pharmacy, branch, super-admin, staff counter | A | DashKit; facts strips, work lists, dark next-up card |
| Workbench | pharmacy orders, branch orders, prescriptions, POS | A | queue 320 · record fluid · inspector 260; real receipt |
| Split records | patient record, consultations, ward, patient directory | A | identity band + timeline + rail; drawer on directory |
| Table + drawer | finance, branches, staff, inventory | A | table hugs rows; footer closes; drawer per record |
| Auth | sign in, signup, forgot, reset, verify, pending, rejected | A | AuthShell; scope card follows role; step pill |
| Landing | `/` | A | serif hero, shared record, three views, stamped flow |
| Interior headers | patient orders, patient profile, doctor appointments, pharmacy inventory, staff counter | A | `PageHeader`: eyebrow, serif title, facts strip |
| Long tail | ~70 staff/pharmacy/branch/hospital screens | B | two token passes: headings, surfaces, rules, radii, shadows |
| Availability UI | `/patient/find` | A | stock × distance × price, consent, quote, order |
| Map screen | `/patient/search`, dashboard rail (Leaflet) | A | keyless muted basemap (Esri Light Gray), framed in a card |

## Known weak points

- `/pharmacy/inventory` still shows the portal label above the page title, so "Pharmacy" reads twice on the first screen.
- `/staff/dashboard` body remains denser than the record pages; the header is editorial, the body is operational.
- Signup step 2 for pharmacy/hospital is a long single column at 360px; the design system would prefer two columns at ≥1100px.

## Verification

- `tsc --noEmit`: 0 errors in `src/`
- `npm run lint`: clean
- `npm run build`: green
- Live: `/patient/orders` h1 "My Orders", chips All 6 / Active 5 / Completed 1; `/staff/dashboard` h1 "Today at the counter"; `/patient/profile` facts name/phone; `/hospital/doctor/appointments` facts; `/pharmacy/inventory` facts lines/healthy/low/out. No horizontal overflow at 1400.
