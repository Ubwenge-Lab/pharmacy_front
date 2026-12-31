import * as M from '../tutorial/mocks.mjs';
const staffApi = [[/staff\/profile\/me/, M.staffProfile], [/notifications/, []]];
const pharm = { role: 'PHARMACIST', user: M.PHARMACIST_USER };
const patient = { role: 'PATIENT', user: M.PATIENT_USER };
// An old order that was placed with an online method: the page must still read neutrally.
const oldOnline = { ...M.order, status: 'ACCEPTED', paymentMethod: 'MTN_MOMO', paymentStatus: 'PENDING' };
export const CASES = [
  {
    name: 'staff-pos-cash-only', ...pharm, path: '/staff/pos',
    api: [...staffApi, [/my-medications/, M.tillMedicines]],
    async prepare(page) {
      await page.getByText('Amoxicillin 500 mg').first().click();
      const labels = await page.locator('[role="group"][aria-label="Payment method"] button').allTextContents();
      console.log('  till methods:', JSON.stringify(labels));
      if (labels.length !== 1 || labels[0] !== 'Cash') throw new Error('till is not cash only');
    },
  },
  {
    name: 'patient-order-cash-note', ...patient, path: '/patient/orders/o-demo-0001',
    api: [[/orders\/o-demo-0001$/, oldOnline], [/notifications/, []]],
    async prepare(page) {
      const t = await page.locator('body').innerText();
      console.log('  note shown:', /Pay with cash at pickup/.test(t), '| provider names:', /mtn|airtel|momo|mobile money|flutterwave/i.test(t), '| pay buttons:', await page.getByRole('button', { name: /^pay /i }).count());
    },
  },
  {
    name: 'patient-checkout-cash-note', ...patient, path: '/patient/checkout',
    localStorage: { cart: { items: M.cartItems, pharmacyId: 'p1', branchId: 'b1', savedAt: Date.parse('2026-12-28T07:00:00Z') } },
    api: [[/notifications/, []]],
  },
];
