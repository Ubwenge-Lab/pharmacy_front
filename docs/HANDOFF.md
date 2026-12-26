# Handoff — E-Vuze web app (state as of 14 Dec 2026)

Written for an agent picking this up cold. Read this top to bottom once; it should let you continue without re-discovery. Everything here was verified against the running app unless marked otherwise.

## Companion documents (read in this order)

1. **`docs/DESIGN-SYSTEM.md`** — the locked design system: tokens, type scale, components, interaction spec, do/don't. If a screen disagrees with it, the screen is wrong.
2. **`docs/FIX-REGISTER.md`** — every bug found, what fixed it, and the 22 open items **with acceptance criteria**.
3. **`docs/WEB-QA-BACKLOG.md`** — the owner's walkthrough grouped by severity.
4. **`docs/TEST-ACCOUNTS.md`** — verified logins.
5. **`docs/E2E-REPORT.md`** — Playwright result and findings.
6. **`docs/MOBILE-PLAN.md`** — the untouched Flutter plan.

---

## 1. Product in one page

E-Vuze connects pharmacies, hospitals and patients in Rwanda.

- **Patients** find a medicine that is in stock near them, collect it or have it delivered (cash today; mobile money pending keys), book hospital appointments, and keep prescriptions/orders on one record.
- **Pharmacies** manage branch stock, orders, point of sale and receipts.
- **Hospitals** run patient records, consultations, admissions/vitals, billing, staff and branches.
- **Admins** approve pharmacies and see system-wide state.

The value proposition is *time*: know where the medicine is, and get it without queueing. The record is the trust layer underneath, not the product.

---

## 2. Repos, branches, policy

| Thing | Value |
|---|---|
| Frontend repo | `Ubwenge-Lab/pharmacy_front` |
| Backend repo | `Ubwenge-Lab/back-end` |
| Root on disk | `C:\Users\Richter Richard NAHO\Desktop\E-Vz\E-vuze\` |
| Frontend worktree | `pharmacy_front-w3` (branch `feat/rollout-tail`) |
| Backend worktree | `back-end-run` (branch `feat/pharmacy-dashboard-today`) |
| Frontend branch heads | `319ebe3` (dev), branch `feat/rollout-tail` |
| Merged PRs | frontend #154, #155, #156, #157, #158, #159, #160, #161, #162; backend #148 |

**Policy:** work lands on a feature branch → PR → merge to `dev`. **`dev → main` is the owner's decision after his own evaluation.** Do not merge to main.

**Worktree gotcha:** `back-end-run/.git` is a *gitfile* pointing at a WSL path (`/mnt/c/...`). Windows git refuses it. Run backend git/gh through WSL:

```bash
wsl.exe -e bash -lc 'cd "/mnt/c/Users/Richter Richard NAHO/Desktop/E-Vz/E-vuze/back-end-run" && git status'
```

`gh` is installed **only in WSL**. Frontend git works natively in bash.

---

## 3. Running locally

```bash
# database + cache (already provisioned)
#   evuze-pg    :5433
#   evuze-redis :6380

# API (Nest, watch mode) — from back-end-run
npm run start:dev            # :4000, prefix /api

# web (Next, production build) — from pharmacy_front-w3
npm run build && npx next start -p 3000
```

Windows/MSYS notes that cost hours if forgotten:
- The shell is git-bash. Native tools (node, git) reject `/c/...` paths — pass `C:/...`.
- `taskkill` needs `MSYS_NO_PATHCONV=1 taskkill.exe /F /PID <pid>`.
- Nest's watcher sometimes fails to kill its own child (`0xC0000142`); if hot reload stops, kill the port and restart.

**Seeds that matter**
```bash
cd back-end-run
./node_modules/.bin/ts-node src/prisma/seed.ts        # base
./node_modules/.bin/ts-node src/prisma/seed-ops.ts    # 30 hospital invoices + Express branch orders
./node_modules/.bin/ts-node src/prisma/seed-ward.ts   # 4 CHUK admissions, 3 vitals each
```

---

## 4. Logins

Full table in **`docs/TEST-ACCOUNTS.md`**. Short version — password `Test@1234` unless noted:

| Role | Email |
|---|---|
| Patient | `patient21@patient.com` |
| Pharmacy owner | `owner1@pharmacy.com` |
| Pharmacist staff | `pharmacist0_0@pharmacy.com` |
| Branch manager | `manager0_0@manager.com` |
| Doctor (CHUK) | `robert@chuk.com` |
| Nurse (CHUK) | `nurse@chuk.com` |
| Receptionist (CHUK) | `receptionist@chuk.com` |
| Hospital admin (CHUK) | `admin@chuk.com` |
| Super admin | `admin@evuze.local` — password in `.env` `SUPER_ADMIN_PASSWORD` (never commit it) |

`sysadmin@evuze.rw` returns 401 with `Test@1234`; password unknown.

**Throttler:** 100 requests/minute/IP. Rapid role-switching returns `429 ThrottlerException` — this is the single most common "bug" report that isn't one. Wait 60s.

---

## 5. Architecture

### Frontend (`src/`)

| Piece | Purpose |
|---|---|
| `components/auth/AuthShell.tsx` | One frame for sign in, signup, forgot, reset, verify, pending, rejected. Inset dark panel, scope card, 322/360 card, compliance line |
| `components/dashboard/DashKit.tsx` | Presentational kit for role dashboards (greeting, hero, work list, dark card, right column) |
| `components/workbench/OrderWorkbench.tsx` | Queue · record · inspector on one route (`?order=`, `?rx=`) |
| `components/shell/PageHeader.tsx` | Eyebrow + serif title + facts strip for interior pages |
| `components/patient/PatientSidebar|Topbar` | Patient shell, 236↔64, grouped nav, identity footer |
| `components/map/*` | Leaflet; muted Esri Light Gray basemap; Directions handoff |
| `components/hospital/HospitalSidebar`, `components/staff/StaffSidebar` | Role shells |
| `app/globals.css` | Tokens, `.app-side` / `.app-main`, `.auth-*`, `.lp-*` |

### Backend additions (this engagement)

- `src/availability/` — **new module**
  - `GET /availability?q&lat&lng&radius` — stock × distance × price, approved branches only, batch dedupe, nearest-outside-radius fallback
  - `GET /availability/delivery-quote?branchId&lat&lng` — flat 2,000 RWF (matches orders) + ETA from distance
  - `PATCH /availability/location` — stores `lastLat/lastLng` **only** with `consent: true`
- `src/doctors/availability` — `GET /doctors/:id/slots`; module was imported but never registered (404) until fixed
- `src/appointments/appointments.service.ts` — booking now requires a real slot: shift window + 30-minute grid + minute-precision duplicate check
- `src/hospitals/hospitals.service.ts` — `validateHospitalAccess` now accepts staff/doctor membership, not only the hospital owner (was 403 for every staff member)
- `src/triangulation/triangulation.service.ts` — removed the silent location write on search

---

## 6. What changed, chronologically

1. **Layout system** — `.app-side`/`.app-main`, 236↔64 rails, grouped nav for hospital/staff; DashKit for dashboards; content column `flex-1` restored after it collapsed to ~700px.
2. **Workbench (family C)** — orders, branch orders, prescriptions, POS on one route with inspector; real receipt from `GET /pos/sales/:id`; proved stock 150→149 and a CASH sale.
3. **Split records (family D)** — patient record, consultations, ward, patient directory. Removed `MOCK_PATIENT_VITALS`/`MOCK_PATIENT_APPOINTMENTS`.
4. **Tables (family E)** — finance, branches, staff; table hugs rows, cards above the fold, closing footers.
5. **Auth shell** — five screens, then signup and rejected; premium scope card + step pill + CTA naming the choice.
6. **Landing** — rebuilt on the same language; no invented social proof.
7. **Long tail** — two token passes over ~140 files (headings, surfaces, rules, radii, shadows).
8. **Patient app** — new 236↔64 shell, name-not-email top bar, dashboard rebuilt, muted basemap, Directions handoff.
9. **Availability UI** — `/patient/find`: search, consent-gated location, distance/price/stock, delivery quote, cash order. Verified order `ORD-20261213-B3A1`.
10. **E2E** — Playwright config + 8 role specs + `docs/E2E-REPORT.md` (5 pass, 3 assertion-level failures).
11. **Docs** — `TEST-ACCOUNTS.md`, `DESIGN-ROLLOUT.md`, `WEB-QA-BACKLOG.md`.

---

## 7. The design system (what "premium" means here)

> This section is the summary. **`docs/DESIGN-SYSTEM.md` is the locked specification** — tokens, component inventory, interaction rules and the change process. Build against that file.

**Tokens** (`app/globals.css`): canvas `#FBF8F3`, tile `#FFFDF9`, ink `#1B211C`, muted `#5B6670`, rule `#E6E1D6`, action `#1F5D4C`, press `#17463A`, wash `#EAF2EE`, clay `#B4552D`, amber `#8A6A1F`. Deep auth panel `#123A31`.

**Type:** Fraunces for display only; Inter for everything else. Interior title 26px, dashboard 24px, card title 19px, body 11–12px, labels 8.5px uppercase with 0.14em tracking.

**The pattern, applied everywhere:**
1. **Full-height rails** — columns reach the bottom; empty space becomes structure.
2. **Closing footers** — every list says "End of … · N of N".
3. **Empty states carry the action** — "No vitals recorded yet… Record triage vitals →".
4. **Meta anchored at the bottom of the rail** — care coordination, account links.
5. **Facts live in the header** — never three big KPI tiles repeating the same numbers.
6. **No invented content** — missing data says "not recorded"; no fabricated zeros, no testimonials, no reference numbers.

**Detail that matters to the owner:** he notices when a page opens with metric tiles instead of a header, when a map is full-colour, when a card repeats a number already in the header, and when a rail's labels collide at 64px.

---

## 8. Decisions taken (do not relitigate without reason)

- **Auth method:** email + password. Google/SSO buttons exist but are **disabled** with a reason; no OAuth/SSO backend.
- **Portal pills** on sign in set context only; role decides landing.
- **Delivery fee:** flat 2,000 RWF in both quote and order. Distance pricing deferred; quote labels itself an estimate.
- **Cash is the only exercisable payment.** Flutterwave keys are absent; the UI never pretends mobile money works.
- **Directions:** hand off to the native navigator via universal Maps URL. No routing engine, no fake straight-line "routes".
- **OCR (agreed 14 Dec):** typed line items at verification is the reliable path; a VLM (Gemini-class) is the **assist** — pre-fill, human confirms. Nothing auto-commits a dose.
- **Scan storage (agreed):** Cloudflare R2 (owner will create the account). Until then, no fabricated scan URLs.
- **Staff settings (agreed):** fold into profile; no separate settings page.
- **Revenue trend (agreed):** drop the card until billing feeds it.
- **Mobile:** after web Wave 2; Flutter phase 1 = auth, search, availability, read-only orders.

---

## 9. Where the web app actually stands

| Area | State |
|---|---|
| Shells + nav (all six portals) | done |
| Dashboards | done |
| Workbench (orders/prescriptions/POS) | done |
| Records (patient/consultations/ward/directory) | done |
| Tables (finance/branches/staff/inventory) | done |
| Auth family | done |
| Landing | done |
| Patient app shell + dashboard | done |
| Patient bodies (search, cart, checkout, notifications) | **legacy inside the new shell** |
| Doctor: calendar, messages, prescription palette, banner | **legacy** |
| Staff: attendance, leave, profile, change password, medication detail | **legacy** |
| Super admin | **needs revisit** |
| Interaction polish (toasts, hover, focus, motion) | **missing** |

Full itemised list: **`docs/WEB-QA-BACKLOG.md`** (28 items, P0–P3); acceptance criteria per defect: **`docs/FIX-REGISTER.md` §B**.

---

## 10. Next tasks, in order (start here)

**Wave 1 — stop the bleeding**
1. **Doctor patient detail crash.** Reproduced: `/hospital/doctor/patient/b39bcac3-…` throws. `hospital/doctor/patient/page.tsx:251` pushes `p.id` (a registration id); `patient/[patientId]/page.tsx` expects a patient id. Pass the real patient id and guard the page so it renders the "No appointments with this patient" state instead of crashing.
2. **Prescription scans.** Currently links to seeded, dead URLs. Decide storage (R2), add an API route that 404s honestly when no scan exists, and tie scans to prescription records.
3. **Toasts + loading/empty states** on the flows touched in 1–2.

**Wave 2 — patient and doctor parity**
Patient search/cart/checkout/notifications bodies; patient detail view; doctor top bar height; calendar surface (slots look clickable — make them do something or disable them); messages shell; prescription palette (blue accents); the missing-endpoint banner; orders density.

**Wave 3 — staff, branch, super admin**
Inventory table + drawer parity, medication detail, attendance, leave, profile, change password, branch add form, super admin revisit, revenue card removal.

**Wave 4 — interaction**
Hover/active/focus audit, transitions on rail collapse and drawers, calendar interaction, messaging flow test.

Then **mobile phase 1**.

---

## 11. Mobile plan (not started — do not start before Wave 2)

**Repo:** `evuze_mobile` (Flutter). Nothing has been touched.

Phase 1 scope:
- Auth: email/password → JWT + refresh, secure storage, role gate (patient only)
- Location permission with explicit consent → `PATCH /availability/location`
- Search + availability list (`GET /availability`), branch detail
- Read-only orders
- Map via `flutter_map` on the same muted tiles; Directions via `url_launcher`

Phase 2: cart, MoMo (needs keys), delivery tracking, appointments.
Keep routing/ETA behind our API so no provider keys ship in the app.

**The mobile agent will need:** `/availability` contract, auth payload shape (`id, email, role, branchId, pharmacyName, status, permissions` — **no name fields**), and the fact that design tokens exist in `globals.css` but no Flutter theme does yet.

---

## 12. Gotchas that will waste your day

1. **Throttler 100/min** — the top false bug report. Also makes Playwright flaky.
2. **All data is seeded.** No production data has ever touched this build.
3. **`User` has no `firstName`/`lastName`** — they live on `user.profile`. Login payload has no name at all.
4. **Prisma `select` strictness** — `Order` has no `totalAmount`/`items` select; use `orderNumber`, `deliveryFee`, and the `orderItems` relation.
5. **Worktree `.git`** backend → use WSL.
6. **`iframe` never fires `onError`** — a missing scan renders as a grey box; that's why PDFs are links, not frames.
7. **Next route groups** — `/hospital/doctor/patient/[patientId]` expects a patient id; the list has registration ids (see Wave 1).
8. **Servers left running** may be orphaned from killed watchers; check `netstat -ano | grep :4000` before assuming hot reload.

---

## 13. Verification playbook

```bash
# frontend
node node_modules/typescript/bin/tsc --noEmit      # expect 0 errors in src/
npm run lint
npm run build

# backend
node_modules/.bin/tsc -p tsconfig.json --noEmit    # expect 0 in src/ (one pre-existing eslint.config.mjs error)

# E2E (frontend, needs :3000 and :4000)
npx playwright test --reporter=list
```

Screenshots used for design review live in `pharmacy_front-design/prototype/shots/`.

**Rule the owner enforces:** every fix ships with proof — a measurement, a screenshot, a real request/response, or a test. "Should work" is not accepted.

---

## 14. Open questions

1. R2 bucket + credentials (owner to create).
2. Which VLM is available to the team for the OCR assist (owner to confirm on Monday).
3. `sysadmin@evuze.rw` password — unknown; likely needs a reseed.
4. Whether messaging is in scope for this cycle or deferred with delivery tracking.
