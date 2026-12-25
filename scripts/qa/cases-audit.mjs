// System admin audit-log browser, and the retired super admin route.
const u = (id, role) => ({ id, email: `${id}@example.org`, role, isVerified: true, profile: { firstName: 'Demo', lastName: id } });
const mk = (n, from = 0) => Array.from({ length: n }, (_, i) => ({
  id: `a${from + i}`, createdAt: new Date(Date.UTC(2026, 11, 28, 6, 0) - (from + i) * 3600e3).toISOString(),
  action: ['LOGIN_SUCCESS', 'ORDER_CREATE', 'PHARMACY_APPROVED', 'LOGIN_FAILURE'][(from + i) % 4], outcome: (from + i) % 4 === 3 ? 'FAILURE' : 'SUCCESS',
  actorId: `0b1c2d3e-${String(from + i).padStart(4, '0')}-bbbb-cccc-000000000000`, actorEmail: `person${from + i}@example.org`, actorRole: ['CASHIER', 'SUPER_ADMIN', 'PHARMACY'][(from + i) % 3],
  entity: ['User', 'Order', 'Pharmacy'][(from + i) % 3], targetId: `0b1c2d3e-aaaa-bbbb-cccc-${String(from + i).padStart(12, '0')}`,
  ip: '10.0.0.1', metadata: { password: 'should-never-show' },
}));
// Bounded route: plain array, X-Total-Count, X-Next-Cursor (the id of the last row) while more rows exist.
const list = (url) => { const cur = url.searchParams.get('cursor'); const off = cur ? Number(cur.slice(1)) + 1 : 0; const n = Math.min(50, 80 - off); return { __body: mk(n, off), __headers: { 'X-Total-Count': '80', ...(off + n < 80 ? { 'X-Next-Cursor': `a${off + n - 1}` } : {}) } }; };
const sys = u('u-sy', 'SYSTEM_ADMIN');
export const CASES = [
  { name: 'audit-sysadmin', role: 'SYSTEM_ADMIN', user: sys, path: '/system-admin/audit-logs', api: [[/audit-logs/, list], [/notifications/, []]],
    async prepare(p) {
      await p.getByText('Showing 50 of 80').waitFor({ timeout: 8000 });
      if (/should-never-show|10\.0\.0\.1|@example\.org/.test(await p.locator('main').innerText())) throw new Error('payload leaked');
      await p.getByRole('button', { name: 'Load more' }).click();
      await p.getByText('Showing 80 of 80').waitFor({ timeout: 8000 });
    } },
  { name: 'audit-sysadmin-empty', role: 'SYSTEM_ADMIN', user: sys, path: '/system-admin/audit-logs', api: [[/audit-logs/, { __body: [], __headers: { 'X-Total-Count': '0' } }], [/notifications/, []]],
    prepare: (p) => p.getByText('No audit entries yet').waitFor({ timeout: 8000 }) },
  { name: 'audit-sysadmin-error', role: 'SYSTEM_ADMIN', user: sys, path: '/system-admin/audit-logs', shot: true, api: [[/notifications/, []]],
    prepare: async (p) => { await p.route('**/audit-logs*', (r) => r.fulfill({ status: 500, contentType: 'application/json', headers: { 'access-control-allow-origin': 'http://localhost:3900', 'access-control-allow-credentials': 'true' }, body: '{}' })); await p.reload(); await p.getByText('We could not load the audit logs.').waitFor({ timeout: 8000 }); } },
  { name: 'audit-superadmin-moved', role: 'SUPER_ADMIN', user: u('u-sa', 'SUPER_ADMIN'), path: '/super-admin/audit', shot: false, api: [[/notifications/, []]],
    prepare: async (p) => { await p.waitForURL('**/super-admin/dashboard', { timeout: 8000 }); throw new Error('OK redirected to ' + new URL(p.url()).pathname); } },
];
