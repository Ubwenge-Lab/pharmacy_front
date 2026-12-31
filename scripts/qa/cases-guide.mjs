// /how-it-works as a signed-in person: header swaps to "Open app", back link, role guide, deep links.
import * as M from '../tutorial/mocks.mjs';
const u = (id, role, extra = {}) => ({ id, email: `${id}@example.org`, role, isVerified: true, profile: { firstName: 'Demo', lastName: id }, ...extra });
const api = [[/notifications/, []]];
async function expectUi(page, { open, back, tab, hasSignIn }) {
  const hdr = page.locator('header.lv-top');
  const openLink = hdr.getByRole('link', { name: /^Open app$/ });
  if (open) { await openLink.waitFor({ timeout: 5000 }); const h = await openLink.getAttribute('href'); if (h !== open) throw new Error(`open href ${h}`); }
  if (!hasSignIn && (await hdr.getByRole('link', { name: 'Sign in' }).count())) throw new Error('Sign in still in header');
  if (hasSignIn && !(await hdr.locator('a[href="/login"]').count())) throw new Error('Sign in missing for signed-out');
  if (back) { const b = page.locator('main').getByRole('link', { name: /Back to my dashboard/ }); if ((await b.getAttribute('href')) !== back) throw new Error('back href'); }
  if (tab) { const sel = await page.getByRole('tab', { selected: true }).innerText(); if (sel.trim() !== tab) throw new Error('tab ' + sel); }
}
export const CASES = [
  { name: 'guide-out', path: '/how-it-works', api, prepare: (p) => expectUi(p, { hasSignIn: true, tab: 'Patient' }) },
  { name: 'guide-patient', role: 'PATIENT', user: M.PATIENT_USER, path: '/how-it-works?track=patient#book', api, prepare: (p) => expectUi(p, { open: '/patient/dashboard', back: '/patient/dashboard', tab: 'Patient' }) },
  { name: 'guide-pharmacist', role: 'PHARMACIST', user: M.PHARMACIST_USER, path: '/how-it-works', api, prepare: (p) => expectUi(p, { open: '/staff/dashboard', back: '/staff/dashboard', tab: 'Pharmacy' }) },
  { name: 'guide-doctor', role: 'DOCTOR', user: M.DOCTOR_USER, path: '/how-it-works', api, prepare: (p) => expectUi(p, { open: '/hospital/doctor/dashboard', back: '/hospital/doctor/dashboard', tab: 'Hospital' }) },
  { name: 'guide-sysadmin', role: 'SYSTEM_ADMIN', user: u('u-sy', 'SYSTEM_ADMIN'), path: '/how-it-works', api, prepare: (p) => expectUi(p, { open: '/system-admin/dashboard', back: '/system-admin/dashboard', tab: 'Patient' }) },
];
// Language (known: React hydration warning #418 on every non-English prerendered page, unrelated): the app stored fr under i18nextLng while an old 'language' key still says en. The guide must be French.
CASES.push({ name: 'guide-follows-app-language', role: 'PATIENT', user: M.PATIENT_USER, path: '/how-it-works', api, localStorage: { language: 'en', i18nextLng: 'fr' },
  prepare: async (p) => { await p.waitForTimeout(800); const h = await p.getByRole('heading', { level: 1 }).innerText(); if (/Learn E-Vuze/.test(h)) throw new Error('page is English: ' + h); if ((await p.locator('html').getAttribute('lang')) !== 'fr') throw new Error('html lang'); } });
