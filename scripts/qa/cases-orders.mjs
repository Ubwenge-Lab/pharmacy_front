import * as M from '../tutorial/mocks.mjs';
const staffApi = [[/staff\/profile\/me/, M.staffProfile], [/notifications/, []]];
const pharm = { role: 'PHARMACIST', user: M.PHARMACIST_USER };
export const CASES = [
  {
    name: 'staff-orders-preparing', ...pharm, path: '/staff/orders',
    api: [...staffApi, [/orders\/pharmacy-orders/, M.pharmacyOrders('PREPARING')]],
    async prepare(page) { await page.getByRole('button', { name: /expand order/i }).first().click(); await page.waitForTimeout(300); const b = page.getByRole('button', { name: /^mark as ready/i }); const bg = await b.evaluate((e) => getComputedStyle(e).backgroundColor); const col = await b.evaluate((e) => getComputedStyle(e).color); console.log('  primary button bg', bg, 'text', col); await b.scrollIntoViewIfNeeded(); },
  },
];
