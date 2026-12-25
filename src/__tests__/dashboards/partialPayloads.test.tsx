import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, v?: string | Record<string, unknown>) => (typeof v === 'string' ? v : key) }),
}));
jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }) }));
const mockGet = jest.fn();
jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { get: (...a: unknown[]) => mockGet(...a), post: jest.fn() },
  unwrapData: (d: unknown) => (Array.isArray(d) ? d : []),
}));
let mockProfile: unknown = null;
jest.mock('@/services/staffProfile', () => ({ fetchStaffProfile: () => Promise.resolve(mockProfile), invalidateStaffProfile: jest.fn() }));

import StaffDashboard from '@/app/staff/dashboard/page';
import PharmacyDashboard from '@/app/pharmacy/dashboard/page';
import { humanize, normalizeAttendance, normalizeToday, normalizeStaffProfile, cleanOrders } from '@/lib/dashboardSafe';

type Routes = Record<string, unknown>;
function serve(routes: Routes) {
  mockGet.mockImplementation((url: string) => {
    for (const [frag, body] of Object.entries(routes)) {
      if (url.includes(frag)) return Promise.resolve({ data: body, headers: {} });
    }
    return Promise.resolve({ data: null, headers: {} });
  });
}
beforeEach(() => { mockGet.mockReset(); localStorage.clear(); mockProfile = null; });

const ORDERS = [
  { id: 'o1', orderNumber: 'EV-1043', status: 'PREPARING', total: 3200, paymentMethod: 'CASH', createdAt: '2026-12-28T06:20:00Z', patient: { firstName: 'Demo', lastName: 'Patient' } },
  { id: 'o2', orderNumber: 'EV-1042', status: 'READY_FOR_PICKUP', total: 1800, paymentMethod: 'MTN_MOMO', createdAt: '2026-12-28T05:40:00Z', patient: null },
];

describe('helpers', () => {
  test('humanize never throws', () => {
    expect(humanize(undefined)).toBe('Unknown');
    expect(humanize(null)).toBe('Unknown');
    expect(humanize('READY_FOR_PICKUP')).toBe('Ready for pickup');
  });
  test('attendance: only an object with a status counts as a shift', () => {
    for (const bad of [null, undefined, '', [], {}, 'x', 5]) expect(normalizeAttendance(bad)).toBeNull();
    expect(normalizeAttendance({ status: 'APPROVED', clockInTime: '2026-12-28T06:00:00Z' })?.status).toBe('APPROVED');
  });
  test('today: any shape comes back complete', () => {
    for (const bad of [null, undefined, [], {}, 'x', { pharmacy: null, orders: [], stock: 3 }]) {
      const t = normalizeToday(bad);
      expect(t.pharmacy.name).toBe('');
      expect(t.orders.revenue).toBe(0);
      expect(t.branches).toEqual([]);
      expect(t.stock.zeroLines).toEqual([]);
    }
    expect(normalizeToday({ orders: { revenue: '1500' }, branches: [{ id: 'b', revenue: 5 }, null] }).branches).toEqual([{ id: 'b', name: 'Branch', orders: 0, revenue: 5 }]);
  });
  test('orders without id are dropped, a missing status is empty', () => {
    expect(cleanOrders([{ id: 'a' }, { status: 'X' }, null, 'z'])).toEqual([{ id: 'a', status: '' }]);
    expect(cleanOrders({})).toEqual([]);
  });
  test('profile without a branch', () => {
    expect(normalizeStaffProfile({ firstName: 'A' })?.branch.name).toBe('');
    expect(normalizeStaffProfile(null)).toBeNull();
  });
});

describe('staff dashboard survives partial payloads', () => {
  const partials: Array<[string, Routes]> = [
    ['everything empty', {}],
    ['attendance as an empty list', { 'attendance/my-current': [], 'orders/pharmacy-orders': ORDERS }],
    ['attendance as an empty object', { 'attendance/my-current': {}, 'orders/pharmacy-orders': ORDERS }],
    ['orders with no status and no patient', { 'orders/pharmacy-orders': [{ id: 'x1' }, { id: 'x2', status: null, patient: null }] }],
    ['orders as an object, not a list', { 'orders/pharmacy-orders': { items: [] } }],
  ];
  test.each(partials)('%s', async (_name, routes) => {
    serve(routes);
    await act(async () => { render(<StaffDashboard />); });
    await waitFor(() => expect(screen.getByText('Today at the counter')).toBeInTheDocument());
  });
  test('a profile with no branch still greets', async () => {
    mockProfile = { firstName: 'Ada' };
    serve({ 'orders/pharmacy-orders': ORDERS });
    await act(async () => { render(<StaffDashboard />); });
    await waitFor(() => expect(screen.getByText('Today at the counter')).toBeInTheDocument());
    expect(screen.getByText(/Ada/)).toBeInTheDocument();
  });
});

describe('pharmacy dashboard survives partial payloads', () => {
  const partials: Array<[string, Routes]> = [
    ['today is an empty list', { 'dashboard/today': [], 'pharmacy-orders': [], 'daily-revenue': [] }],
    ['today is an empty object', { 'dashboard/today': {}, 'pharmacy-orders': ORDERS, 'daily-revenue': {} }],
    ['today has no pharmacy or stock', { 'dashboard/today': { orders: { revenue: 1000 } }, 'pharmacy-orders': ORDERS }],
    ['branch rows without names', { 'dashboard/today': { branches: [{ id: 'b1' }] }, 'pharmacy-orders': [{ ...ORDERS[0], branchId: 'b1' }] }],
    ['daily revenue rows with missing fields', { 'dashboard/today': {}, 'daily-revenue': { dailyTotal: [{}, { revenue: '12' }] } }],
    ['orders with no status', { 'dashboard/today': {}, 'pharmacy-orders': [{ id: 'q1' }] }],
  ];
  test.each(partials)('%s', async (_name, routes) => {
    serve(routes);
    await act(async () => { render(<PharmacyDashboard />); });
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument());
  });
});

describe('realistic payloads render and show the 60 second tour card on both', () => {
  test('staff', async () => {
    mockProfile = { firstName: 'Demo', lastName: 'Pharmacist', branch: { name: 'Kimihurura', pharmacy: { name: 'Sample Pharmacy A' } } };
    serve({
      'attendance/my-current': { id: 'a1', status: 'APPROVED', clockInTime: '2026-12-28T06:00:00Z' },
      'orders/pharmacy-orders': ORDERS,
    });
    await act(async () => { render(<StaffDashboard />); });
    expect(await screen.findByText('help.tourTitle')).toBeInTheDocument();
    expect(screen.getByText('Today at the counter')).toBeInTheDocument();
    expect(screen.getByText('Approved')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/mtn|airtel|momo/i);
  });
  test('pharmacy', async () => {
    serve({
      'dashboard/today': {
        date: '2026-12-28', pharmacy: { id: 'p1', name: 'Sample Pharmacy A', branches: 1 },
        orders: { total: 3, settled: 2, waiting: 1, cancelled: 0, revenue: 5000, averageBasket: 2500 },
        paymentMix: [{ method: 'CASH', count: 2, amount: 5000 }],
        branches: [{ id: 'b1', name: 'Kimihurura', orders: 3, revenue: 5000 }],
        stock: { lines: 10, healthy: 8, zero: 1, low: 1, zeroLines: [{ id: 'm1', name: 'Amoxicillin', quantity: 0, threshold: 5 }] },
        recent: [],
      },
      'pharmacy-orders': ORDERS,
      'daily-revenue': { dailyTotal: [{ date: '2026-12-27', revenue: 4000 }, { date: '2026-12-28', revenue: 5000 }] },
    });
    await act(async () => { render(<PharmacyDashboard />); });
    expect(await screen.findByText('help.tourTitle')).toBeInTheDocument();
    expect(screen.getByText(/Sample Pharmacy A/)).toBeInTheDocument();
  });
});
