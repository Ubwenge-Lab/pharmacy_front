// Pages with dropdowns, for before/after screenshots of the shared select style.
//   node scripts/qa-pages.mjs --base http://localhost:4150 --cases scripts/qa/cases-selects.mjs --lang en --out <dir>
import * as M from '../tutorial/mocks.mjs';
import { CASES as ALL } from './cases-all.mjs';

const HID = M.HOSPITAL_ID;
const pick = (re) => ALL.filter((c) => re.test(c.name)).map((c) => ({ ...c, shot: true }));
export const CASES = [
  {
    name: 'sel_patient_booking', role: 'PATIENT', user: M.PATIENT_USER, path: '/patient/appointments',
    api: [[/^\/appointments$/, []], [/^\/hospitals$/, [{ id: HID, name: M.HOSPITAL.name, address: M.HOSPITAL.address }]], [/^\/hospitals\/[^/]+\/doctors$/, [M.DOCTOR]], [/consultation-fee/, { consultationFee: 5000 }], [/^\/doctors\/[^/]+\/slots$/, { date: '2026-12-29', slots: ['09:00', '09:30'], timeZone: 'Africa/Kigali' }], [/notifications/, []]],
    prepare: async (p) => { await p.getByRole('button', { name: /appointment|rendez-vous|gahunda/i }).first().click(); await p.waitForTimeout(500); await p.locator('select').first().selectOption(HID).catch(() => {}); await p.waitForTimeout(400); },
  },
  ...pick(/^recept_hospital_receptionist_walkin-registration$|^hadmin_hospital_admin_appointments$|^owner_pharmacy_inventory_add$|^patient_patient_checkout$/),
];
