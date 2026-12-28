// Small subset that runs in CI (see .github/workflows/web-qa.yml and docs/WEB-QA-CI.md): public pages, the patient booking
// drawer and the hospital admin "Add staff" dialog. Mocked API, English, no real back-end.
//   QA_TAP=1 QA_CONSOLE=1 node scripts/qa-pages.mjs --base http://localhost:3900 --cases scripts/qa/cases-ci.mjs --out /tmp/qa-ci
import * as M from '../tutorial/mocks.mjs';

const none = [[/notifications/, []]];
const HID = M.HOSPITAL_ID;
const hadmin = { id: 'u-ha', email: 'u-ha@example.org', role: 'HOSPITAL_ADMIN', isVerified: true, profile: { firstName: 'Demo', lastName: 'Admin' }, hospitalId: HID, hospitalName: M.HOSPITAL.name, status: 'APPROVED', hospitalStatus: 'APPROVED' };

export const CASES = [
  { name: 'ci_landing', path: '/', api: none, shot: false },
  { name: 'ci_find', path: '/find', api: none, shot: false },
  { name: 'ci_login', path: '/login', api: none, shot: false },
  { name: 'ci_signup', path: '/signup', api: none, shot: false },
  { name: 'ci_forgot', path: '/forgot-password', api: none, shot: false },
  {
    name: 'ci_patient_booking_drawer', role: 'PATIENT', user: M.PATIENT_USER, path: '/patient/appointments', tapTouchOnly: true,
    api: [
      [/^\/appointments$/, []],
      [/^\/hospitals$/, [{ id: HID, name: M.HOSPITAL.name, address: M.HOSPITAL.address }]],
      [/^\/hospitals\/[^/]+\/doctors$/, [M.DOCTOR]],
      [/consultation-fee/, { consultationFee: 5000 }],
      [/^\/doctors\/[^/]+\/slots$/, { date: '2026-12-29', slots: ['09:00', '09:30'], timeZone: 'Africa/Kigali', utcOffset: '+02:00' }],
      ...none,
    ],
    async prepare(p) {
      await p.getByRole('button', { name: 'Book an appointment' }).first().click();
      await p.getByLabel('Hospital').selectOption(HID);
      await p.getByLabel('Doctor').selectOption(M.DOCTOR.id);
      // tomorrow's day chip (fixed clock 2026-12-28), then the slots load
      await p.locator('button[aria-pressed]').filter({ hasText: /29/ }).first().click();
      await p.getByRole('button', { name: '09:00' }).waitFor({ timeout: 8000 });
    },
  },
  {
    name: 'ci_hospital_admin_add_staff', role: 'HOSPITAL_ADMIN', user: hadmin, path: '/hospital/admin/staff', tapTouchOnly: true,
    api: [[new RegExp('^/hospitals/[^/]+/staff$'), []], ...none],
    async prepare(p) {
      await p.getByRole('button', { name: 'Add staff' }).first().click();
      await p.getByRole('dialog').waitFor();
    },
  },
];
