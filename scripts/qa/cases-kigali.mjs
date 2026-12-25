// Appointment times are Kigali time whatever the browser zone is: run with --tz Africa/Kigali and --tz America/Los_Angeles.
// The mock appointment starts at 09:00 Kigali: stored wall clock date 09:00Z (the legacy convention), real instant startsAt 07:00Z.
import * as M from '../tutorial/mocks.mjs';
const u = (id, role, extra = {}) => ({ id, email: `${id}@example.org`, role, isVerified: true, profile: { firstName: 'Demo', lastName: id }, ...extra });
const HID = M.HOSPITAL_ID;
const appt = (over = {}) => ({ id: 'k1', date: '2026-12-29T09:00:00.000Z', startsAt: '2026-12-29T07:00:00.000Z', status: 'SCHEDULED', type: 'IN_PERSON', reason: 'Check-up', doctorId: 'd-demo', hospitalId: HID,
  doctor: M.DOCTOR, hospital: M.HOSPITAL, patient: { firstName: 'Demo', lastName: 'Patient' }, patientId: 'p1', ...over });
const need = async (page, text, scope = 'main') => {
  await page.waitForTimeout(600);
  const t = await page.locator(scope).first().innerText();
  if (!t.toLowerCase().includes(text.toLowerCase())) throw new Error(`expected "${text}" in: ${t.replace(/\s+/g, ' ').slice(0, 300)}`);
};
const not = async (page, text) => { const t = await page.locator('main').first().innerText(); if (t.includes(text)) throw new Error(`unexpected "${text}"`); };
const list = [appt(), appt({ id: 'k2', type: 'ONLINE', date: '2026-12-29T14:00:00.000Z', startsAt: '2026-12-29T12:00:00.000Z' })];
const legacy = list.map(({ startsAt, ...a }) => a); // older API build without startsAt
export const CASES = [
  { name: 'k-patient-appointments', role: 'PATIENT', user: M.PATIENT_USER, path: '/patient/appointments', api: [[/^\/appointments$/, list], [/notifications/, []]],
    async prepare(p) { await need(p, '09:00'); await need(p, '14:00'); await need(p, 'Kigali time'); await not(p, '11:00'); } },
  { name: 'k-patient-appointments-legacy', role: 'PATIENT', user: M.PATIENT_USER, path: '/patient/appointments', shot: false, api: [[/^\/appointments$/, legacy], [/notifications/, []]],
    async prepare(p) { await need(p, '09:00'); await need(p, '14:00'); await not(p, '11:00'); } },
  { name: 'k-doctor-appointments', role: 'DOCTOR', user: M.DOCTOR_USER, path: '/hospital/doctor/appointments', api: [[/^\/appointments$/, legacy], [/notifications/, []]],
    async prepare(p) { await need(p, '09:00'); await need(p, 'Kigali'); await not(p, '11:00'); } },
  { name: 'k-admin-appointments', role: 'HOSPITAL_ADMIN', user: u('u-ha', 'HOSPITAL_ADMIN', { hospitalId: HID, hospitalName: M.HOSPITAL.name, status: 'APPROVED', hospitalStatus: 'APPROVED' }), path: '/hospital/admin/appointments', api: [[/appointments/, legacy], [/notifications/, []]],
    async prepare(p) { await need(p, '09:00'); await not(p, '11:00'); } },
  { name: 'k-receptionist-list', role: 'RECEPTIONIST', user: M.RECEPTIONIST_USER, path: '/hospital/receptionist/appointment-list?date=2026-12-29', api: [[/receptionist\/appointments/, [{ id: 'r1', patientName: 'Demo Patient', doctorName: 'Dr. Claire Demo', specialty: 'General', scheduledAt: '2026-12-29T09:00:00.000Z', status: 'SCHEDULED' }]], [/notifications/, []]],
    async prepare(p) { await need(p, '09:00'); await not(p, '11:00'); } },
];
