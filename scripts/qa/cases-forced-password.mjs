// Browser QA (mocked API) for the first-login change-password page of every hospital role, with the account flagged.
//   node scripts/qa-pages.mjs --base http://localhost:4050 --cases scripts/qa/cases-forced-password.mjs --lang rw --out /tmp/qa-forced
import * as M from '../tutorial/mocks.mjs';

const none = [[/notifications/, []]];
const flagged = (u) => ({ ...u, requiresPasswordChange: true });
const hospital = { hospitalId: M.HOSPITAL_ID, hospitalName: M.HOSPITAL.name, status: 'ACTIVE' };
const nurse = { id: 'u-nu', email: 'nurse@example.org', role: 'NURSE', isVerified: true, ...hospital, profile: { firstName: 'Demo', lastName: 'Nurse' } };
const admin = { id: 'u-ha', email: 'admin@example.org', role: 'HOSPITAL_ADMIN', isVerified: true, ...hospital, status: 'APPROVED', hospitalStatus: 'APPROVED', profile: { firstName: 'Demo', lastName: 'Admin' } };

export const CASES = [
  { name: 'forced_nurse', role: 'NURSE', user: flagged(nurse), path: '/hospital/nurse/change-password', api: none },
  { name: 'forced_doctor', role: 'DOCTOR', user: flagged(M.DOCTOR_USER), path: '/hospital/doctor/change-password', api: none },
  { name: 'forced_admin', role: 'HOSPITAL_ADMIN', user: flagged(admin), path: '/hospital/admin/change-password', api: none },
  { name: 'forced_receptionist', role: 'RECEPTIONIST', user: flagged(M.RECEPTIONIST_USER), path: '/hospital/receptionist/change-password', api: none },
  { name: 'voluntary_doctor', role: 'DOCTOR', user: M.DOCTOR_USER, path: '/hospital/doctor/change-password', api: none },
];
