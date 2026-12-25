// Every portal page that can be reached without a real back-end: one case per route, API answers [] unless a mock is given.
// Roles map to a forged (unsigned) session; the web app only decodes it, the API decides in real life.
import * as M from '../tutorial/mocks.mjs';

const u = (id, role, extra = {}) => ({ id, email: `${id}@example.org`, role, isVerified: true, profile: { firstName: 'Demo', lastName: id }, ...extra });
const USERS = {
  staff: ['PHARMACIST', M.PHARMACIST_USER],
  cashier: ['CASHIER', u('u-cs', 'CASHIER')],
  owner: ['PHARMACY', u('u-ow', 'PHARMACY', { pharmacyStatus: 'APPROVED', pharmacyId: 'p1', pharmacyName: 'Sample Pharmacy A' })],
  branch: ['BRANCH_MANAGER', u('u-bm', 'BRANCH_MANAGER', { branchId: 'b1', pharmacyId: 'p1', status: 'APPROVED' })],
  patient: ['PATIENT', M.PATIENT_USER],
  superadmin: ['SUPER_ADMIN', u('u-sa', 'SUPER_ADMIN')],
  sysadmin: ['SYSTEM_ADMIN', u('u-sy', 'SYSTEM_ADMIN')],
  hadmin: ['HOSPITAL_ADMIN', u('u-ha', 'HOSPITAL_ADMIN', { hospitalId: M.HOSPITAL_ID, hospitalName: M.HOSPITAL.name, status: 'APPROVED', hospitalStatus: 'APPROVED' })],
  doctor: ['DOCTOR', M.DOCTOR_USER],
  nurse: ['NURSE', u('u-nu', 'NURSE', { hospitalId: M.HOSPITAL_ID, hospitalName: M.HOSPITAL.name, status: 'ACTIVE' })],
  recept: ['RECEPTIONIST', M.RECEPTIONIST_USER],
};
const common = [[/staff\/profile\/me/, M.staffProfile], [/notifications/, []]];
const api = {
  staff: [...common, [/orders\/pharmacy-orders/, M.pharmacyOrdersMixed], [/my-medications/, M.tillMedicines]],
  patient: [[/^\/appointments$/, M.appointments], [/^\/hospitals$/, M.hospitals], [/orders\/my-orders/, [M.order]], [/notifications/, []]],
};

const PAGES = {
  staff: ['/staff/dashboard', '/staff/orders', '/staff/pos', '/staff/inventory', '/staff/inventory/add', '/staff/prescriptions', '/staff/attendance', '/staff/leave', '/staff/profile', '/staff/change-password'],
  cashier: ['/cashier', '/staff/orders', '/staff/pos'],
  owner: ['/pharmacy/dashboard', '/pharmacy/orders', '/pharmacy/orders/o1', '/pharmacy/inventory', '/pharmacy/inventory/add', '/pharmacy/branches', '/pharmacy/branches/new', '/pharmacy/analytics', '/pharmacy/patients', '/pharmacy/leave', '/pharmacy/map', '/pharmacy/notifications', '/pharmacy/profile', '/pharmacy/verification'],
  branch: ['/branch/dashboard', '/branch/orders', '/branch/pos', '/branch/inventory', '/branch/inventory/add', '/branch/staff', '/branch/staff/new', '/branch/analytics', '/branch/attendance', '/branch/leave', '/branch/map', '/branch/notifications', '/branch/prescriptions', '/branch/prescription-upload', '/branch/transfers', '/branch/verification', '/branch/change-password'],
  patient: ['/patient/dashboard', '/patient/search', '/patient/find', '/patient/cart', '/patient/checkout', '/patient/orders', '/patient/orders/o1', '/patient/appointments', '/patient/prescriptions', '/patient/medications', '/patient/messages', '/patient/notifications', '/patient/pharmacies', '/patient/profile'],
  superadmin: ['/super-admin/dashboard', '/super-admin/analytics', '/super-admin/audit', '/super-admin/branches', '/super-admin/hospitals', '/super-admin/map', '/super-admin/notifications', '/super-admin/patients', '/super-admin/pharmacies', '/super-admin/profile', '/super-admin/verification'],
  sysadmin: ['/system-admin/dashboard', '/system-admin/audit-logs', '/system-admin/errors', '/system-admin/health', '/system-admin/settings', '/system-admin/setup-check', '/system-admin/usage', '/system-admin/users'],
  hadmin: ['/hospital/admin/dashboard', '/hospital/admin/appointments', '/hospital/admin/departments', '/hospital/admin/finance', '/hospital/admin/inventory', '/hospital/admin/reports', '/hospital/admin/schedule', '/hospital/admin/settings', '/hospital/admin/staff', '/hospital/admin/verification'],
  doctor: ['/hospital/doctor/dashboard', '/hospital/doctor/appointments', '/hospital/doctor/consultations', '/hospital/doctor/inventory', '/hospital/doctor/messages', '/hospital/doctor/patient', '/hospital/doctor/prescription', '/hospital/doctor/schedule', '/hospital/doctor/settings'],
  nurse: ['/hospital/nurse/dashboard', '/hospital/nurse/medications', '/hospital/nurse/messages', '/hospital/nurse/notes', '/hospital/nurse/outpatient-triage', '/hospital/nurse/patients', '/hospital/nurse/schedule', '/hospital/nurse/settings', '/hospital/nurse/vitals'],
  recept: ['/hospital/receptionist/dashboard', '/hospital/receptionist/appointment-list', '/hospital/receptionist/checkingQueue', '/hospital/receptionist/leave-request', '/hospital/receptionist/notifications', '/hospital/receptionist/patient-list', '/hospital/receptionist/patient-registration', '/hospital/receptionist/profile', '/hospital/receptionist/walkin-registration', '/hospital/receptionist/change-password'],
};

export const CASES = Object.entries(PAGES).flatMap(([who, paths]) =>
  paths.map((path) => ({
    name: `${who}${path.replace(/\//g, '_')}`,
    role: USERS[who][0],
    user: USERS[who][1],
    path,
    api: api[who] || common,
    shot: false,
    localStorage: who === 'patient' && path.includes('checkout') ? { cart: { items: M.cartItems, pharmacyId: 'p1', branchId: 'b1', savedAt: Date.parse('2026-12-28T07:00:00Z') } } : undefined,
  })),
);
