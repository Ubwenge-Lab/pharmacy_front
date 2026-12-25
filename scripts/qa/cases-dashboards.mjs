// Staff and owner dashboards with payloads shaped like the back-end's real answers (see pharmacies.service getToday, staff.service getMyProfile).
import * as M from '../tutorial/mocks.mjs';

const orders = [
  { id: 'o1', orderNumber: 'EV-1043', status: 'PREPARING', type: 'PICKUP', total: 3200, paymentMethod: 'CASH', createdAt: '2026-12-28T06:20:00.000Z', branchId: 'b1', patient: { firstName: 'Demo', lastName: 'Patient' } },
  { id: 'o2', orderNumber: 'EV-1042', status: 'READY_FOR_PICKUP', type: 'PICKUP', total: 1800, paymentMethod: 'CASH', createdAt: '2026-12-28T05:40:00.000Z', branchId: 'b1', patient: { firstName: 'Sample', lastName: 'Visitor' } },
  { id: 'o3', orderNumber: 'EV-1041', status: 'COMPLETED', type: 'PICKUP', total: 2500, paymentMethod: 'CASH', createdAt: '2026-12-28T04:10:00.000Z', updatedAt: '2026-12-28T04:30:00.000Z', branchId: 'b1', patient: null },
];
const staffProfile = { id: 'st1', firstName: 'Demo', lastName: 'Pharmacist', role: 'PHARMACIST', user: { email: 'pharmacist@example.org', role: 'PHARMACIST' }, branch: { id: 'b1', name: 'Kimihurura', pharmacy: { name: 'Sample Pharmacy A' } }, permissions: { permissions: ['UPDATE_ORDER_STATUS', 'VIEW_ORDERS', 'PROCESS_SALES'] } };
const today = {
  date: '2026-12-28', pharmacy: { id: 'p1', name: 'Sample Pharmacy A', branches: 2 },
  orders: { total: 3, settled: 1, waiting: 2, cancelled: 0, revenue: 2500, averageBasket: 2500, byStatus: { PREPARING: 1, READY_FOR_PICKUP: 1, COMPLETED: 1 } },
  paymentMix: [{ method: 'CASH', count: 1, amount: 2500 }],
  branches: [{ id: 'b1', name: 'Kimihurura', orders: 3, revenue: 2500 }, { id: 'b2', name: 'Remera', orders: 0, revenue: 0 }],
  stock: { lines: 24, healthy: 20, zero: 1, low: 3, zeroLines: [{ id: 'm1', name: 'Amoxicillin 500 mg', quantity: 0, threshold: 10 }] },
  recent: [],
};
const days = Array.from({ length: 14 }, (_, i) => ({ date: new Date(Date.UTC(2026, 11, 15 + i)).toISOString().slice(0, 10), revenue: 1200 + i * 310 }));
const owner = { id: 'u-ow', email: 'owner@example.org', role: 'PHARMACY', isVerified: true, pharmacyStatus: 'APPROVED', pharmacyId: 'p1', pharmacyName: 'Sample Pharmacy A', profile: { firstName: 'Demo', lastName: 'Owner' } };

export const CASES = [
  {
    name: 'staff-dashboard-real', role: 'PHARMACIST', user: M.PHARMACIST_USER, path: '/staff/dashboard',
    api: [[/staff\/profile\/me/, staffProfile], [/attendance\/my-current/, { id: 'a1', status: 'APPROVED', clockInTime: '2026-12-28T06:00:00.000Z' }], [/orders\/pharmacy-orders/, orders], [/notifications/, []]],
    async prepare(page) { console.log('  tour card:', await page.getByRole('heading', { name: /60 second/i }).count(), '| heading:', await page.getByText('Today at the counter').count()); },
  },
  {
    name: 'staff-dashboard-thin', role: 'PHARMACIST', user: M.PHARMACIST_USER, path: '/staff/dashboard', shot: false,
    api: [[/staff\/profile\/me/, { id: 'x' }], [/orders\/pharmacy-orders/, [{ id: 'z' }]], [/notifications/, []]],
  },
  {
    name: 'pharmacy-dashboard-real', role: 'PHARMACY', user: owner, path: '/pharmacy/dashboard',
    api: [[/dashboard\/today/, today], [/orders\/pharmacy-orders/, orders], [/daily-revenue/, { dailyTotal: days }], [/notifications/, []], [/branches\/my-branches/, today.branches]],
    async prepare(page) { console.log('  tour card:', await page.getByRole('heading', { name: /60 second/i }).count(), '| heading:', await page.getByRole('heading', { name: 'Dashboard' }).count()); },
  },
  {
    name: 'pharmacy-dashboard-thin', role: 'PHARMACY', user: owner, path: '/pharmacy/dashboard', shot: false,
    api: [[/notifications/, []]],
  },
];
