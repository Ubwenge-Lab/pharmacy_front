// Upload contract: one flow per area, both response shapes (storage "object" and the inline fallback), 503 retry.
// The signed preview address points at a made-up object-storage host that the runner answers with a 1x1 PNG,
// so the page's CSP (img-src) is exercised too.
import * as M from '../tutorial/mocks.mjs';

const REF = 'evzdoc:v1:sig:prescription/2026/12/abc.png';
const PREVIEW = 'https://demo.r2.cloudflarestorage.com/prescription/2026/12/abc.png?X-Amz-Signature=demo';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const objectShape = { url: REF, ref: REF, storage: 'object', storageKey: 'prescription/2026/12/abc.png', contentType: 'image/png', size: 70, previewUrl: PREVIEW, previewExpiresAt: '2026-12-28T07:05:00.000Z', fileName: 'rx.png', fileType: 'image/png', sizeKb: 1 };
const inlineShape = { url: `data:image/png;base64,${PNG.toString('base64')}`, storage: 'inline', fileName: 'rx.png', fileType: 'image/png', sizeKb: 1 };
const file = { name: 'rx.png', mimeType: 'image/png', buffer: PNG };
const rxCart = { items: [{ ...M.cartItems[0], requiresPrescription: true }], pharmacyId: 'p1', branchId: 'b1', savedAt: Date.parse('2026-12-28T07:00:00Z') };

const seen = [];
const record = (store) => (url, req) => { store.push(req.postData() || ''); return { id: 'rx1', prescription: { id: 'rx1', fileName: 'rx.png', status: 'PENDING' } }; };
const serveStorage = (page) => page.route('https://demo.r2.cloudflarestorage.com/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: PNG }));

function checkout(name, shape, expected) {
  return {
    name, role: 'PATIENT', user: M.PATIENT_USER, path: '/patient/checkout', localStorage: { cart: rxCart },
    api: [[/^\/upload\/prescription/, shape, 'POST'], [/^\/prescriptions$/, record(seen), 'POST'], [/notifications/, []]],
    async prepare(page) {
      await serveStorage(page);
      await page.locator('input[type=file]').first().setInputFiles(file);
      await page.getByRole('button', { name: /upload prescription/i }).click();
      await page.getByText('Prescription uploaded', { exact: true }).first().waitFor({ timeout: 8000 });
      await page.waitForTimeout(400);
      const body = seen[seen.length - 1] || '';
      if (!body.includes(expected)) throw new Error('prescription not saved with ' + expected + ': ' + body.slice(0, 120));
      if (body.includes('r2.cloudflarestorage')) throw new Error('previewUrl was persisted');
      const img = page.locator('img[alt]').filter({ hasText: '' }).last();
      const ok = await page.evaluate(() => [...document.images].some((i) => i.complete && i.naturalWidth > 0 && /upload|Preview|preview/i.test(i.alt)));
      if (!ok) throw new Error('preview image did not load');
      console.log('  saved fileUrl:', expected.slice(0, 40), '| preview rendered');
    },
  };
}

export const CASES = [
  checkout('upload-patient-object', objectShape, REF),
  checkout('upload-patient-inline', inlineShape, 'data:image/png;base64'),
  {
    name: 'upload-patient-503', role: 'PATIENT', user: M.PATIENT_USER, path: '/patient/checkout', localStorage: { cart: rxCart },
    api: [[/^\/upload\/prescription/, () => ({}), 'POST'], [/notifications/, []]],
    async prepare(page) {
      await page.route('**/upload/prescription', (r) => r.fulfill({ status: 503, contentType: 'application/json', headers: { 'access-control-allow-origin': r.request().headers().origin || '*', 'access-control-allow-credentials': 'true' }, body: JSON.stringify({ message: 'Storage unavailable' }) }));
      await page.locator('input[type=file]').first().setInputFiles(file);
      await page.getByRole('button', { name: /upload prescription/i }).click();
      await page.getByText(/not available right now|indisponible|ntibishoboka/i).first().waitFor({ timeout: 8000 });
      console.log('  503 shows the retry message');
    },
  },
  {
    name: 'upload-branch-object', role: 'BRANCH_MANAGER', user: { id: 'u-bm', email: 'u-bm@example.org', isVerified: true, branchId: 'b1', pharmacyId: 'p1', status: 'APPROVED', profile: { firstName: 'Demo', lastName: 'Manager' } }, path: '/branch/prescription-upload',
    api: [[/^\/upload\/prescription/, objectShape, 'POST'], [/staff-direct-upload/, (u, req) => { seen.push(req.postData() || ''); return { prescription: { id: 'rx2', fileName: 'rx.png', status: 'PENDING', aiProcessingStatus: 'PENDING' } }; }, 'POST'], [/staff\/profile\/me/, { ...M.staffProfile, branch: { id: 'b1', name: 'Kimihurura', pharmacy: { name: 'Sample Pharmacy A' } } }], [/notifications/, []]],
    async prepare(page) {
      await serveStorage(page);
      await page.getByRole('button', { name: /walk-in patient/i }).click();
      await page.getByPlaceholder(/Patient name/i).fill('Demo Walkin');
      await page.locator('input[type=file]').first().setInputFiles(file);
      await page.getByRole('button', { name: /submit prescription/i }).click();
      await page.getByText('Prescription submitted').waitFor({ timeout: 8000 });
      const body = seen[seen.length - 1] || '';
      if (!body.includes(REF)) throw new Error('not attached with ref: ' + body.slice(0, 120));
      await page.waitForTimeout(400);
      console.log('  branch upload attached ref');
    },
  },
  {
    name: 'upload-pharmacy-photo-inline', role: 'PHARMACY', user: { id: 'u-ow', email: 'owner@example.org', isVerified: true, pharmacyStatus: 'APPROVED', pharmacyId: 'p1', pharmacyName: 'Sample Pharmacy A', profile: { firstName: 'Demo', lastName: 'Owner' } }, path: '/pharmacy/profile',
    api: [[/pharmacies\/profile\/me/, { id: 'p1', name: 'Sample Pharmacy A', pharmacyStatus: 'APPROVED' }, 'GET'], [/pharmacies\/profile\/me/, {}, 'PUT'], [/^\/upload\/medication-image/, inlineShape, 'POST'], [/notifications/, []]],
    async prepare(page) {
      await page.locator('input[type=file]').first().setInputFiles({ ...file });
      await page.waitForTimeout(800);
      const shown = await page.evaluate(() => [...document.images].some((i) => i.src.startsWith('data:image/png') && i.naturalWidth > 0));
      if (!shown) throw new Error('new photo not shown');
      console.log('  photo shown');
    },
  },
];
