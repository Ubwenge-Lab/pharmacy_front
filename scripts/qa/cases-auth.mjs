// Browser QA cases for the public auth pages (mocked API): sign-in, sign-up (patient, facility, submitted), password recovery,
// Run with --lang en|fr|rw.
//   node scripts/qa-pages.mjs --base http://localhost:3900 --cases scripts/qa/cases-auth.mjs --lang rw --out /tmp/qa-auth
import * as M from '../tutorial/mocks.mjs';

const none = [[/notifications/, []]];
const fill = async (page, values) => {
  const inputs = page.locator('form input:not([readonly])');
  for (let i = 0; i < values.length; i += 1) if (values[i] != null) await inputs.nth(i).fill(values[i]);
};

export const CASES = [
  { name: 'auth_login', path: '/login', api: none },
  { name: 'auth_signup_patient', path: '/signup', api: none },
  { name: 'auth_signup_role_hospital', path: '/signup', api: none, prepare: async (page) => { await page.getByRole('radio').nth(2).click(); } },
  { name: 'auth_signup_facility', path: '/signup?type=pharmacy', api: none },
  {
    name: 'auth_signup_submitted', path: '/signup?type=hospital', api: [...none, [/auth\/register\/hospital/, { message: 'ok' }, 'POST']],
    prepare: async (page) => {
      // fields by position inside the sections (labels differ per language); open section 2 before filling it
      const fields = page.locator('form input:not([readonly])');
      const values = ['Sample Hospital', 'Rep Name', 'Kigali', '2020-01-01', 'owner@example.org', '0788000000', 'Passw0rd!x', 'Passw0rd!x'];
      for (let i = 0; i < values.length; i += 1) {
        if (i === 4) await page.locator('.auth-sec-h button').nth(1).click();
        await fields.nth(i).fill(values[i]);
      }
      await page.locator('form button[type=submit]').click();
      await page.waitForTimeout(600);
    },
  },
  {
    name: 'auth_login_error', path: '/login', api: [...none, [/auth\/login/, { __status: 401, __body: { message: 'Invalid credentials' } }, 'POST']],
    prepare: async (page) => { await page.locator('#email').fill('staff@example.org'); await page.locator('input[type=password]').fill('wrong-password'); await page.locator('form button[type=submit]').click(); await page.waitForTimeout(500); },
  },
  { name: 'auth_pending', path: '/pending-approval', role: 'PHARMACY', user: { id: 'u1', email: 'owner@example.org', firstName: 'Owner', pharmacyStatus: 'PENDING' }, claims: { pharmacyStatus: 'PENDING' }, api: none },
  { name: 'auth_rejected', path: '/pharmacy-rejected', role: 'PHARMACY', user: { id: 'u1', email: 'owner@example.org', firstName: 'Owner', pharmacyStatus: 'REJECTED' }, claims: { pharmacyStatus: 'REJECTED' }, api: none },
  { name: 'auth_forgot', path: '/forgot-password', api: none },
  {
    name: 'auth_forgot_sent', path: '/forgot-password', api: [...none, [/forgot-password/, { ok: true }, 'POST']],
    prepare: async (page) => { await page.locator('input[type=email]').fill('staff@example.org'); await page.locator('form button[type=submit]').click(); await page.waitForTimeout(500); },
  },
  { name: 'auth_reset', path: '/reset-password?email=staff@example.org', api: none },
  { name: 'auth_verify_email', path: '/verify-email?email=staff@example.org', api: none },
];
