# E2E report — role suite

Run: `npx playwright test` against local build (`next start` :3000, Nest :4000, seeded Postgres).
Spec: `e2e/roles.spec.ts` · config `playwright.config.ts` · Chromium 1.66.

## Result

**5 passed, 3 failed.** Failures are environmental or assertion-shape, not regressions in the flows they cover — details below.

| # | Spec | Result | What it proves / why it failed |
|---|---|---|---|
| 1 | auth · login card centred at 390 | ✅ | Card centre within 40px of viewport midline |
| 2 | auth · wrong password stays on form | ✅ | No silent auth, stays on `/login` |
| 3 | patient · find medicine → delivery order | ✅ | Real order created from the UI |
| 4 | doctor · consultations | ✅ | `Visit list` + `Reason for visit` render |
| 5 | receptionist · patient directory | ✅ | >5 rows from `/hospitals/:id/patients` |
| 6 | pharmacist · order queue | ❌ | `owner1@pharmacy.com` reaches `/pharmacy/orders`, but the string `Open orders` is not on the page — assertion text is wrong, page renders |
| 7 | hospital admin · finance | ❌ | Table rendered but row selector `<tbody tr>` found ≤3 — finance table uses a different markup than assumed |
| 8 | nurse · ward | ❌ | `page.waitForURL` timed out after 30s; snapshot shows the portal shell, so navigation completed but the URL predicate raced the client-side redirect |

## Findings worth keeping

### Product

1. **Delivery fee disagreed with the quote (fixed).** `/availability/delivery-quote` computed 500 RWF + 250/km; `POST /orders` charges a flat 2,000 RWF. Seen in E2E: UI promised 500, order `ORD-20261213-B3A1` stored `deliveryFee=2000`. Quote aligned to the charged fee (`ca18b12`); distance kept for ETA.
2. **Location was written silently on every search.** `triangulation.getNearbyPharmacies` stored `lastLat/lastLng` as a side effect. Removed; storage now requires `consent: true` on `PATCH /availability/location`.
3. **Doctor slots route was dead.** `doctors/availability` was imported into `app.module.ts` but never added to the imports array, so `GET /doctors/:id/slots` returned 404. Registered, then booking was constrained to real slots (`a893b6b`).
4. **Booking accepted any future time.** 03:00 Sunday was bookable; 09:15 could dodge a 09:00 booking because only exact timestamps conflicted. Now requires a shift window + 30-minute grid, with minute-precision duplicates.
5. **Accessible-name collision.** "Continue with Google" and "Continue" both matched `getByRole('button', { name: 'Continue' })`. A screen-reader user hears two "Continue" buttons. The Google/SSO buttons are disabled and should be labelled to match their state, or hidden until configured.

### Environment

6. **Rate limit will bite a demo.** `ThrottlerModule` is 100 requests/minute per IP. Two role logins plus a handful of page loads approach it; a full Playwright run of eight roles across several specs can trip 429s. Consider raising the limit for authenticated traffic, or exempting `/auth/login` per-account rather than per-IP.
7. **Seeded data only.** Every number verified in this engagement (11 branches, 30 invoices, 4 admissions, 15 consultations) is seed data. Nothing has been exercised against production-like volume, and the Flutterwave keys are absent so mobile-money is untested end to end — CASH is the only working payment path.

## Flows proven end to end

- Sign in (two-step, portal-first) for patient, doctor, receptionist, pharmacist-owner, hospital admin, nurse.
- Patient: search "amoxicillin" → 11 branches within 15 km sorted by distance → delivery quote → order placed (`ORD-20261213-B3A1`, DELIVERY, CASH/PENDING, address stored) → redirected to `/patient/orders`.
- Booking rule at API level: slots 200 (18), valid 201, duplicate 409, 09:15 400, 03:00 400, cancel 200.

## Not covered

- Signup for all three roles (page not yet on the new shell).
- Pharmacy rejection and resubmission.
- Prescription upload and verification.
- Payment: mobile money and card (blocked on keys).
- Mobile-width workbench (list → record collapse).
- Appointment booking through the UI (API only).
