# Web app QA backlog

Acknowledged from your walkthrough (13 Dec). Every item below is tracked; nothing is dismissed. Severity is about what blocks testing or trust, not how big the fix is.

## P0 — broken or blocking

| # | Item | What I confirmed | Fix shape |
|---|---|---|---|
| 1 | Doctor → patient "view details" crashes | Reproduced: `/hospital/doctor/patient/b39bcac3…` throws "This page couldn't load". The list passes a registration id; the record page filters appointments by `patientId` and then reads fields off missing data | Pass the real `patientId`, guard the page, and show the "no appointments" state instead of crashing |
| 2 | Prescription PDF scan opens a hardcoded link | Scan URLs are seed placeholders; the viewer links to them and nothing opens | Store scans behind an API route (`GET /prescriptions/:id/scan`) that streams or redirects; if none exists, say "no scan uploaded" |
| 3 | Prescription → pharmacy → hospital linkage | PDFs are seeded and not tied to a real prescription record | Decide the model: scan belongs to a prescription, prescription belongs to a patient + prescriber; seed accordingly |
| 4 | OCR / medication extraction is undecided | Doctors handwrite or scan; nothing reads them | Evaluate: a vision model (the "nano banana"/Gemini-class option), a hosted OCR (Textract/Document AI), or a pharmacist-typing step. Recommend: typed line items at verification as the reliable path, OCR as an assist |
| 5 | Manager sign-in | **Verified working**: `manager0_0@manager.com` / `Test@1234`, `/branch/dashboard` renders | No code fix; likely throttler or stale session. Documented in TEST-ACCOUNTS |

## P1 — layout does not match the system

| # | Item | Detail |
|---|---|---|
| 6 | Patient app pages | Collapsed sidebar looks wrong (icons/text collision); detail views feel oversized; pages are wider/looser than the hospital equivalents. The shell and dashboard were rebuilt; the rest of the patient bodies were not |
| 7 | Patient detail view | Still the old layout — dense header, no facts strip, no closing footer |
| 8 | Doctor top bar | Taller than the other portals; not standardised |
| 9 | Doctor calendar | Not rebuilt; slots look clickable but nothing happens |
| 10 | Doctor messages | Old legacy styling; flow untested |
| 11 | Prescription page | Blue accents outside the token palette |
| 12 | Missing-endpoint banner | Doctor page shows an endpoint gap — needs either the endpoint or an honest empty state |
| 13 | Staff inventory | Doesn't match the pharmacy inventory pattern (table + drawer + footer) |
| 14 | Opened medication | Legacy detail styling |
| 15 | Attendance | Not restyled |
| 16 | Leave | Not restyled |
| 17 | Staff profile | Not restyled |
| 18 | Change password | Needs review (both pharmacy and staff variants) |
| 19 | Staff settings | Does not exist; decide whether it should |
| 20 | Branch "add" flow | Reported broken styling; also check the form's behaviour |
| 21 | Orders overview | Wider/looser than the rest |
| 22 | Super admin | Needs a full revisit against the new system |
| 23 | Revenue trend card | Bars enabled on a card that never showed real revenue; the new card should either use real data or state there is none |

## P2 — interaction and feedback

| # | Item | Detail |
|---|---|---|
| 24 | Toasts | Missing or silent in several flows; users get no confirmation after actions |
| 25 | Hover / active / focus states | Inconsistent; buttons do not visibly respond in places |
| 26 | Loading and empty states | Some screens flash; some show nothing |
| 27 | Motion | No transitions; collapsing the rail, opening drawers and switching tabs jump |
| 28 | Calendar slot interaction | Clicking a slot does nothing; needs either a booking action or a disabled state |

## P3 — features still unverified

- Messaging end-to-end (doctor ↔ patient, staff ↔ staff)
- Prescription upload and verification as a real flow
- Wards/discharge and bed transfer
- Super-admin approvals against a pending pharmacy
- Mobile Money/card (blocked on keys)

## Plan

**Wave 1 — stop the bleeding (P0 + feedback)**
Patient detail crash, PDF scan path, toast feedback, loading/empty states. Small, high trust.

**Wave 2 — patient and doctor parity (P1: 6–12, 21)**
Patient pages and detail, doctor top bar, calendar surface, messages shell, prescription palette, missing-endpoint honest state, orders density.

**Wave 3 — staff, branch, super admin (P1: 13–20, 22–23)**
Inventory table + drawer, medication detail, attendance, leave, profile, change password, settings decision, branch add form, super admin revisit, revenue card.

**Wave 4 — interaction polish (P2)**
Hover/active/focus audit across the design system, transitions, calendar interaction, messaging flow test.

## Mobile

Holding until Wave 2 closes. The mobile app depends on the same API and the same visual language; shipping it while patient pages are being rebuilt would mean building the reference twice. After Wave 2, phase 1 (auth, search, availability, read-only orders) can run in parallel with Waves 3–4.

## Decisions needed from you

1. **OCR:** typed line items at verification (reliable, slower) vs OCR-assisted (faster, needs a model and review UI). My recommendation: typed first, OCR as an assist behind the same screen.
2. **Prescription scans:** is there object storage (S3/R2) available, or do we keep them in the database for now?
3. **Staff settings:** one settings page per portal, or fold it into profile?
4. **Revenue trend:** real data only, or drop the card until billing feeds it?
