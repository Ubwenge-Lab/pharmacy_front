// Super admin and system admin portals (and the owner / hospital admin home for comparison) with payloads shaped like the real API.
import * as M from '../tutorial/mocks.mjs';

const u = (id, role, extra = {}) => ({ id, email: `${id}@example.org`, role, isVerified: true, profile: { firstName: 'Demo', lastName: id }, ...extra });
const SA = u('u-sa', 'SUPER_ADMIN');
const SY = u('u-sy', 'SYSTEM_ADMIN');
const ago = (h) => new Date(Date.UTC(2026, 11, 28, 7, 0) - h * 3600e3).toISOString();
const comp = (done, total, extra = {}) => ({ requiredTotal: total, requiredAccepted: done, missing: [], pendingReview: [], rejectedOrExpired: [], complete: done === total, ...extra });

const pharmacies = [
  { id: 'ph1', name: 'Sample Pharmacy A', address: 'KG 7 Ave, Kigali', status: 'PENDING', createdAt: ago(30), email: 'a@example.org', documentCompleteness: comp(1, 3, { pendingReview: ['RDB_CERTIFICATE'], missing: ['PHARMACY_LICENSE'] }) },
  { id: 'ph2', name: 'Sample Pharmacy B', address: 'Huye', status: 'PENDING', createdAt: ago(80), email: 'b@example.org', documentCompleteness: comp(3, 3) },
  { id: 'ph3', name: 'Sample Pharmacy C', address: 'Musanze', status: 'APPROVED', createdAt: ago(900), email: 'c@example.org' },
  { id: 'ph4', name: 'Sample Pharmacy D', address: 'Rubavu', status: 'REJECTED', createdAt: ago(700), email: 'd@example.org' },
];
const hospitals = [
  { id: 'h1', name: 'Sample Hospital One', address: 'Kigali', status: 'PENDING', createdAt: ago(20), email: 'h1@example.org', documentCompleteness: comp(2, 4, { rejectedOrExpired: ['OPERATING_LICENSE'], missing: ['TAX_CERT'] }) },
];
const branches = [
  { id: 'b9', name: 'Remera Branch', status: 'PENDING', branchStatus: 'PENDING', pharmacy: { name: 'Sample Pharmacy C' }, manager: { email: 'mgr@example.org' }, createdAt: ago(5), documentCompleteness: comp(0, 2, { missing: ['A', 'B'] }) },
];
const list = (rows) => ({ __body: rows, __headers: { 'X-Total-Count': String(rows.length) } });
const analytics = { totalPharmacies: 4, activePharmacies: 1, pendingPharmacies: 2, totalPatients: 120, totalOrders: 540, totalRevenue: 1250000, monthlyRevenue: 320000 };
const patients = Array.from({ length: 6 }, (_, i) => ({ id: `pt${i}`, email: `patient${i}@example.org`, firstName: 'Sample', lastName: `Patient ${i}`, createdAt: ago(100 + i), isActive: true }));
const setup = {
  database: true, redis: false, documentStorage: true, emailProvider: false, sentry: true, otlp: false,
  videoProvider: { name: 'jitsi-public', configured: true },
  jwt: { accessSecretOk: true, refreshSecretOk: true, secretsDiffer: true },
  flags: { appEnv: 'production', enforceVerificationDocs: true, aiPrescriptionReading: false, geminiConfigured: false },
};
const health = {
  api: { version: '1.4.0', appEnv: 'production', uptimeSeconds: 183000 }, database: { ok: true, latencyMs: 12 }, redis: 'not configured', migrations: { applied: 41, latest: '20261220_add_x' },
  jobs: [{ jobName: 'appointment-reminders', lastRun: { startedAt: ago(1), finishedAt: ago(1), ok: true, errorMessage: null }, nextRunAt: ago(-1) }, { jobName: 'document-expiry', lastRun: { startedAt: ago(3), finishedAt: ago(3), ok: false, errorMessage: 'timeout' }, nextRunAt: ago(-3) }],
};
const usage = { generatedAt: ago(0), usersByRole: { PATIENT: 120, PHARMACY: 4, DOCTOR: 8 }, pharmaciesByStatus: { APPROVED: 1, PENDING: 2, REJECTED: 1 }, hospitalsByStatus: { PENDING: 1 }, branchesByStatus: { PENDING: 1, APPROVED: 3 }, orders: { last7Days: 54, last30Days: 210 }, appointments: { last7Days: 12, last30Days: 40 }, verificationDocumentsPendingReview: 3 };
const users = Array.from({ length: 7 }, (_, i) => ({ id: `u${i}`, email: `user${i}@example.org`, role: ['PATIENT', 'PHARMACY', 'DOCTOR'][i % 3], isActive: i !== 4, isVerified: true, createdAt: ago(50 * i), firstName: 'Demo', lastName: `User${i}` }));

const saApi = [
  [/super-admin\/pharmacies\/pending/, list(pharmacies.filter((p) => p.status === 'PENDING'))],
  [/super-admin\/hospitals\/pending/, list(hospitals)], [/super-admin\/branches\/pending/, branches],
  [/super-admin\/pharmacies/, pharmacies], [/super-admin\/analytics/, analytics], [/super-admin\/patients/, patients], [/super-admin\/revenue/, []],
  [/super-admin\/verification\/documents/, []], [/^\/pharmacies$/, pharmacies], [/system-admin\/stats/, { systemUptime: 183000, activeErrors: 2, auditLogsToday: 31 }], [/notifications/, []],
];
const syApi = [
  [/system-admin\/stats/, { systemUptime: 183000, activeErrors: 2, auditLogsToday: 31 }], [/system-admin\/health/, health], [/system-admin\/setup-check/, setup], [/system-admin\/usage/, usage],
  [/system-admin\/users/, users], [/system-admin\/audit-logs/, list([])], [/support\/tickets\/settings/, {}], [/notifications/, []],
];
const owner = u('u-ow', 'PHARMACY', { pharmacyStatus: 'APPROVED', pharmacyId: 'p1', pharmacyName: 'Sample Pharmacy A' });
const hadmin = u('u-ha', 'HOSPITAL_ADMIN', { hospitalId: M.HOSPITAL_ID, hospitalName: M.HOSPITAL.name, status: 'APPROVED', hospitalStatus: 'APPROVED' });

const SAP = ['/super-admin/dashboard', '/super-admin/pharmacies', '/super-admin/pharmacies?filter=pending', '/super-admin/hospitals', '/super-admin/branches', '/super-admin/verification', '/super-admin/patients', '/super-admin/analytics', '/super-admin/map', '/super-admin/notifications', '/super-admin/profile'];
const SYP = ['/system-admin/dashboard', '/system-admin/health', '/system-admin/setup-check', '/system-admin/usage', '/system-admin/errors', '/system-admin/audit-logs', '/system-admin/users', '/system-admin/settings'];
const setupBad = { ...setup, database: true, redis: false, documentStorage: false, emailProvider: false, otlp: false, videoProvider: { name: 'jaas', configured: false }, jwt: { accessSecretOk: true, refreshSecretOk: false, secretsDiffer: true }, flags: { ...setup.flags, aiPrescriptionReading: true } };
const nm = (p) => p.replace(/^\//, '').replace(/[/?=]/g, '_');
export const CASES = [
  ...SAP.map((path) => ({ name: nm(path), role: 'SUPER_ADMIN', user: SA, path, api: saApi })),
  ...SYP.map((path) => ({ name: nm(path), role: 'SYSTEM_ADMIN', user: SY, path, api: syApi })),
  { name: 'system-admin_setup-check-attention', role: 'SYSTEM_ADMIN', user: SY, path: '/system-admin/setup-check', api: [[/system-admin\/setup-check/, setupBad], ...syApi] },
  { name: 'super-admin_dashboard-empty', role: 'SUPER_ADMIN', user: SA, path: '/super-admin/dashboard', api: [[/super-admin\/(pharmacies|hospitals|branches)/, []], [/notifications/, []]] },
  { name: 'how-it-works_admin_guide', role: 'SYSTEM_ADMIN', user: SY, path: '/how-it-works', api: [[/notifications/, []]] },
  { name: 'how-it-works_admin_public', path: '/how-it-works?track=admin', api: [] },
  { name: 'ref_pharmacy_dashboard', role: 'PHARMACY', user: owner, path: '/pharmacy/dashboard', api: [[/notifications/, []]] },
  { name: 'ref_hospital_admin_dashboard', role: 'HOSPITAL_ADMIN', user: hadmin, path: '/hospital/admin/dashboard', api: [[/notifications/, []]] },
];
