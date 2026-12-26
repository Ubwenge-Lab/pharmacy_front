// Booking sends the slot as Kigali wall clock with the slots reply's offset (+02:00), never a browser-zone instant.
// Run with --tz America/Los_Angeles (and Pacific/Auckland). The request body is checked in `prepare`.
import * as M from '../tutorial/mocks.mjs';
const HID = M.HOSPITAL_ID;
const sent = {};
const fail = (m) => { throw new Error(m); };
const slotsReply = (withOffset) => () => ({ date: '2026-12-29', slots: ['09:00', '09:30'], timeZone: 'Africa/Kigali', ...(withOffset ? { utcOffset: '+02:00' } : {}) });
const record = (key) => (url, req) => { sent[key] = JSON.parse(req.postData() || '{}'); return {}; };
const expectDate = (key, want) => { const got = sent[key]?.date; if (got !== want) fail(`${key}: expected date ${want}, request was ${JSON.stringify(sent[key])}`); };

const patientCase = (name, withOffset, want) => ({
  name, role: 'PATIENT', user: M.PATIENT_USER, path: '/patient/appointments', shot: false,
  api: [
    [/^\/appointments\/book$/, record(name), 'POST'],
    [/^\/appointments$/, []],
    [/^\/hospitals$/, [{ id: HID, name: M.HOSPITAL.name, address: M.HOSPITAL.address }]],
    [/^\/hospitals\/[^/]+\/doctors$/, [M.DOCTOR]],
    [/consultation-fee/, { consultationFee: 5000 }],
    [/^\/doctors\/[^/]+\/slots$/, slotsReply(withOffset)],
    [/notifications/, []],
  ],
  async prepare(p) {
    await p.getByRole('button', { name: 'Book an appointment' }).first().click();
    await p.getByLabel('Hospital').selectOption(HID);
    await p.getByLabel('Doctor').selectOption(M.DOCTOR.id);
    // tomorrow's chip (the fixed clock is 2026-12-28 09:00 Kigali); chips are day buttons with aria-pressed
    await p.locator('button[aria-pressed]').filter({ hasText: /^\s*\w{3}\s*29/ }).first().click().catch(async () => { await p.locator('button[aria-pressed="false"]').first().click(); });
    await p.getByRole('button', { name: '09:00' }).click();
    await p.getByLabel('Reason for the visit').fill('Follow-up');
    await p.getByRole('button', { name: 'Book appointment' }).click();
    await p.waitForTimeout(800);
    expectDate(name, want);
  },
});

export const CASES = [
  patientCase('book-patient-offset', true, '2026-12-29T09:00:00+02:00'),
  patientCase('book-patient-legacy-no-offset', false, '2026-12-29T09:00:00.000Z'),
  { name: 'book-receptionist-offset', role: 'RECEPTIONIST', user: M.RECEPTIONIST_USER, path: '/hospital/receptionist/appointment-list', shot: false,
    api: [
      [/^\/appointments\/book-for-patient$/, record('book-receptionist-offset'), 'POST'],
      [/patients\/search/, { id: 'p1', firstName: 'Demo', lastName: 'Patient', phone: '+250788000000', nationalId: '1199080000000000', registered: true }],
      [/\/doctors$/, [M.DOCTOR]],
      [/^\/doctors\/[^/]+\/slots$/, slotsReply(true)],
      [/receptionist\/appointments/, []],
      [/notifications/, []],
    ],
    async prepare(p) {
      await p.getByRole('button', { name: /Book appointment/ }).first().click();
      await p.getByLabel('National ID or phone number').fill('+250788000000');
      await p.getByRole('button', { name: 'Find' }).click();
      await p.waitForTimeout(500);
      await p.getByLabel('Doctor').selectOption(M.DOCTOR.id);
      await p.getByLabel('Date').fill('2026-12-29');
      await p.getByRole('button', { name: '09:00' }).click();
      await p.getByLabel('Reason for the visit').fill('Follow-up');
      await p.getByRole('button', { name: 'Book appointment' }).last().click();
      await p.waitForTimeout(800);
      expectDate('book-receptionist-offset', '2026-12-29T09:00:00+02:00');
    } },
];
