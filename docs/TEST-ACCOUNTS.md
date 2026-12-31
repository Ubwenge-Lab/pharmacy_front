# Test accounts — local, seeded database

All accounts below were checked against the running API (`:4000`) and web app (`:3000`) on the merged `dev` branch.

**Universal password:** `Test@1234` — except the super admin.

| Role | Email | Password | Lands on | Notes |
|---|---|---|---|---|
| Patient | `patient21@patient.com` | `Test@1234` | `/patient/dashboard` | 6 orders, 5 live; the account used for the availability and order E2E |
| Pharmacy owner | `owner1@pharmacy.com` | `Test@1234` | `/pharmacy/dashboard` | Approved; 17-order queue, POS, inventory |
| Pharmacist (staff) | `pharmacist0_0@pharmacy.com` | `Test@1234` | `/staff/dashboard` | Staff shell: counter, prescriptions, inventory |
| Branch manager | `manager0_0@manager.com` | `Test@1234` | `/branch/dashboard` | Branch dashboard and orders |
| Doctor | `robert@chuk.com` | `Test@1234` | `/hospital/doctor/dashboard` | CHUK cardiology; 15 consultations, patient records |
| Nurse | `nurse@chuk.com` | `Test@1234` | `/hospital/nurse/dashboard` | CHUK ward: 4 admissions with vitals |
| Receptionist | `receptionist@chuk.com` | `Test@1234` | `/hospital/receptionist/dashboard` | CHUK patient directory (11 patients) |
| Hospital admin | `admin@chuk.com` | `Test@1234` | `/hospital/admin/dashboard` | Finance (30 invoices), staff, wards |
| Super admin | `admin@evuze.local` | see `.env` `SUPER_ADMIN_PASSWORD` | `/super-admin/dashboard` | **Different password** — read it from `.env` `SUPER_ADMIN_PASSWORD`, never commit it |
| System admin | `sysadmin@evuze.rw` | — | `/system-admin/dashboard` | Login returned 401 with `Test@1234`; password not recorded — check `.env` or reseed |

## What each role is worth opening

- **Patient** — dashboard, Find medicine (`/patient/find`), orders, profile. Try searching `amoxicillin`.
- **Pharmacist** — counter, prescriptions, POS (`/staff/pos`), inventory.
- **Doctor** — consultations, patient record, appointments (slots are enforced on booking).
- **Nurse** — ward list, admission record, vitals history.
- **Receptionist** — patient directory with drawer.
- **Hospital admin** — finance table + drawer, staff management, branches.
- **Super admin** — system-wide dashboard and pharmacy approvals.

## Known friction when testing

1. **Rate limit is 100 requests/minute per IP.** Rapid role-switching and repeated logins return `429 ThrottlerException`. Wait ~60 seconds, or raise `ThrottlerModule` for local work. This also makes a full Playwright role run flaky.
2. **Everything is seeded data.** No production or real patient data is in this database. Vitals, invoices and orders are synthetic.
3. **Payments:** only `CASH` completes without the Flutterwave keys (absent locally). Selecting MoMo/card will fail.
4. **No rejected-pharmacy account** exists, so `/pharmacy-rejected` cannot be exercised without seeding one.
5. **Signup** creates real rows in the local database — use throwaway emails.

## Accounts referenced in older docs

`back-end/qa/test-report.md` lists only `testpatient@evuze.com` and leaves pharmacy, branch manager and super admin blank. That table is superseded by this file.
