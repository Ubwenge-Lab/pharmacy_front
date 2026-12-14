# Fix register — bugs found, fixes shipped, and what is still owed

Every defect encountered while building the design rollout and the patient flow. **Fixed** items have a commit; **open** items have acceptance criteria so "done" is testable, not a feeling.

---

## A. Fixed and verified

| # | Symptom | Root cause | Fix | Evidence |
|---|---|---|---|---|
| 1 | Content column painted ~700px in a 1400px viewport, dead canvas right | `flex-1` dropped when layouts moved to `.app-main` | `flex-1` restored on all four hospital layouts | `3b0d127`; finance table measured 1099/1400 |
| 2 | `/hospitals/:id/patients` → 403 for every staff member | `validateHospitalAccess` accepted only the hospital owner | Accept ACTIVE staff record or doctor record at that hospital | `78f85f8`; receptionist 403 → 200, 11 patients |
| 3 | Delivery quote 500 RWF, order charged 2,000 | Quote used distance tiers, orders used a flat fee | Quote returns the flat fee and says so; distance kept for ETA | `ca18b12`; order `ORD-20261213-B3A1` fee 2,000 |
| 4 | Patient location stored on every search | `getNearbyPharmacies` wrote `lastLat/lastLng` as a side effect | Write removed; storage only via `PATCH /availability/location` with `consent: true` | `8eba219`; consent:false → `stored:false` |
| 5 | `GET /doctors/:id/slots` → 404 | Module imported but never added to `app.module.ts` imports | Registered | `a893b6b`; SLOTS 200, 18 slots |
| 6 | Booking accepted 03:00 Sunday; 09:15 dodged a 09:00 booking | Only exact-timestamp conflicts were checked | Shift window + 30-minute grid + minute-precision duplicate | `a893b6b`; 201/409/400/400/cancel |
| 7 | Forgot and reset submit buttons nearly invisible | `bg-wash` with white text | Solid `action` button | auth shell rebuild |
| 8 | Verify-email button permanently disabled | Comp used 6 code boxes; API issues 5 digits | 5 boxes, matching `authApi.verifyEmail` | rebuild + live verify screen |
| 9 | Missing prescription scan rendered as an unexplained grey box | `iframe` never fires `onError` | PDFs are a named card + link; "no scan uploaded" stated | `c5db37c` |
| 10 | Inspector read "BRANCH: Branch" | `name.split(' ').slice(-1)` on "Main Branch" | Filters the literal word "branch" | orders workbench |
| 11 | Top bar showed `owner1` as a person | Email local-part used as display name | Name + role + initials, falling back to facility | pharmacy/staff/hospital top bars |
| 12 | Patient record showed plausible vitals for patients with none | `MOCK_PATIENT_VITALS` / `MOCK_PATIENT_APPOINTMENTS` dev fallbacks | Removed; explicit empty states | `9cc6724`, `a632d89` |
| 13 | Auth panel vanished at exactly 1024 | Breakpoint was `max-width: 1024` | Moved to 900 | `79aa116` |
| 14 | Staff page cards pushed below the fold | Table stretched to fill | Table capped 248, scrolls inside itself | `924b855`; content ended 622/880 |
| 15 | Finance table floated in a fixed column with a hole beneath | Table card stretched | Table hugs rows; cards directly below | `3b0d127` |
| 16 | Patient search could only be filtered *by pharmacy* | No stock × geography join | `GET /availability` + `/patient/find` | `8eba219`, `41dc30d` |
| 17 | Two buttons both matched the name "Continue" (E2E) | Google button label contains the submit label | Test selector made exact; buttons remain distinct labels | `6ab35c2` |

## B. Open — with acceptance criteria

| # | Defect | Acceptance criteria | Owner note |
|---|---|---|---|
| B1 | Doctor patient-detail crashes (`/hospital/doctor/patient/<registrationId>`) | Clicking any row in `/hospital/doctor/patient` opens a record with the patient's name, MRN and timeline — or an explicit "No appointments with this patient" state. No error boundary. | **Wave 1, first task.** `hospital/doctor/patient/page.tsx:251` pushes `p.id` (registration id); the detail page expects a patient id |
| B2 | Prescription scan links to dead seeded URLs | If a scan exists, it opens; if not, the UI says "No scan uploaded" and offers re-upload. URL served by an API route, not a hardcoded string. | Needs R2 bucket (owner, Monday) |
| B3 | Handwritten prescriptions cannot be read | Typed line items at verification are the source of truth; a VLM assist pre-fills the fields for a human to confirm. Nothing auto-saves a dose. | VLM choice pending |
| B4 | Prescription PDFs not tied to a real prescription/hospital/pharmacy chain | A scan belongs to a prescription; a prescription to a patient + prescriber; seeded data reflects that chain | Model decision before seeding |
| B5 | Patient pages (search, cart, checkout, notifications, detail) still legacy inside the new shell | Each opens with `PageHeader` + facts, one primary panel, closing footer; no legacy headings or blue accents | Wave 2 |
| B6 | Doctor top bar taller than other portals | Matches the other top bars exactly at 1024 and 1400 | Wave 2 |
| B7 | Calendar slots look clickable, do nothing | Clicking a slot either opens booking for that time or the slot renders visibly disabled; no dead affordance | Wave 2 |
| B8 | Doctor messages page legacy and untested | On-shell, list + thread, send/receive proven with two accounts | Wave 2/4 |
| B9 | Doctor prescription page uses blue accents | Palette-compliant; screenshot in the PR | Wave 2 |
| B10 | Doctor page shows a missing-endpoint banner | Endpoint exists, or the screen states the limitation with an action | Wave 2 |
| B11 | Orders overview too wide/loose | Matches the record-page rhythm: header + facts, list, footer | Wave 2 |
| B12 | Staff inventory not matching pharmacy inventory | Table + drawer + footer, same columns and states | Wave 3 |
| B13 | Opened medication detail legacy | Drawer/page on `PageHeader` + facts + sections | Wave 3 |
| B14 | Attendance, leave, staff profile not restyled | Each on the system; screenshots in PR | Wave 3 |
| B15 | Change password un-reviewed | Both pharmacy and staff variants match the auth card style and show inline validation | Wave 3 |
| B16 | No staff settings page | **Decided:** fold settings into profile; no separate nav item | Wave 3 |
| B17 | Branch "add" form looks broken | Form on the system; success/error toast; branch appears in the list without reload | Wave 3 |
| B18 | Super admin untouched | All super-admin pages reviewed against the system | Wave 3 |
| B19 | Revenue trend card implies data it doesn't have | **Decided:** remove the card until billing feeds it | Wave 3 |
| B20 | Toasts missing/silent after actions | Every mutating action confirms: order placed, status changed, settings saved, resubmitted, error | Wave 1 (as each fix lands) |
| B21 | Hover/active/focus/motion inconsistent | Interaction spec in `DESIGN-SYSTEM.md` §5 implemented across shared components | Wave 4 |
| B22 | Messaging flow never verified | Two accounts exchange a message end to end | Wave 4 |

## C. Not defects (do not "fix")

| Report | Reality |
|---|---|
| Manager cannot sign in | `manager0_0@manager.com` / `Test@1234` works; `/branch/dashboard` renders. Cause is the 100 req/min throttler or a stale cookie |
| Intermittent 429s | `ThrottlerModule` 100/min/IP. Expected. Wait 60s |
| `sysadmin@evuze.rw` 401 | Password not recorded anywhere. Env/seed issue, not a code bug — needs a reseed or `.env` value |

## D. How to verify a fix

1. Repro on `dev` before touching code; note the URL and the exact failure.
2. Fix; `tsc` 0, lint clean, build green.
3. Live check with a real account from `TEST-ACCOUNTS.md`; screenshot or measurement in the PR.
4. Move the row from **B** to **A** here, with the commit.
