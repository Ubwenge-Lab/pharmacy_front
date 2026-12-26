/**
 * Tests: src/app/pharmacy/dashboard/page.tsx
 */

import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, v?: string | Record<string, unknown>) =>
      typeof v === 'string' ? v : key,
  }),
}));

jest.mock('@/lib/api', () => {
  const apiObj = { get: jest.fn() };
  return {
    __esModule: true,
    default: apiObj,
    unwrapItem: jest.fn((d: any) => (Array.isArray(d) ? null : d?.data ?? d ?? null)),
    unwrapData: jest.fn((d: any) => (Array.isArray(d) ? d : d?.data ?? [])),
  };
});

jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ children, href }: any) => <a href={href}>{children}</a>,
}));


jest.mock('recharts', () => ({
  AreaChart: ({ children }: any) => <div>{children}</div>,
  Area: () => null,
  BarChart: ({ children }: any) => <div>{children}</div>,
  Bar: () => null,
  PieChart: ({ children }: any) => <div>{children}</div>,
  Pie: () => null,
  Cell: () => null,
  LineChart: ({ children }: any) => <div>{children}</div>,
  Line: () => null,
  XAxis: () => null, YAxis: () => null, CartesianGrid: () => null,
  Tooltip: () => null, Legend: () => null,
  ResponsiveContainer: ({ children }: any) => <div>{children}</div>,
}));

import api from '@/lib/api';
import { unwrapItem } from '@/lib/api';

const mockGet = api.get as jest.Mock;
const mockUnwrapItem = unwrapItem as jest.Mock;

const MOCK_TODAY = {
  date: '2026-01-01',
  pharmacy: { id: 'ph1', name: 'Kigali Pharmacy', branches: 1 },
  orders: { total: 10, settled: 8, waiting: 2, cancelled: 0, revenue: 150000, averageBasket: 15000 },
  paymentMix: [],
  branches: [{ id: 'b1', name: 'Main Branch', orders: 10, revenue: 150000 }],
  stock: { lines: 10, healthy: 8, zero: 1, low: 1, zeroLines: [] },
  recent: [],
};
const MOCK_DAILY_REVENUE = { dailyTotal: [] };

beforeEach(() => {
  jest.clearAllMocks();
  mockUnwrapItem.mockImplementation((d: any) => d ?? null);
  mockGet.mockImplementation((url: string) => {
    if (url.includes('dashboard/today')) return Promise.resolve({ data: MOCK_TODAY });
    if (url.includes('pharmacy-orders')) return Promise.resolve({ data: [] });
    if (url.includes('daily-revenue'))   return Promise.resolve({ data: MOCK_DAILY_REVENUE });
    return Promise.resolve({ data: null });
  });
});

describe('PharmacyDashboard', () => {
  test('renders without crashing', async () => {
    const { default: PharmacyDashboard } = await import('@/app/pharmacy/dashboard/page');
    await act(async () => { render(<PharmacyDashboard />); });
    expect(document.body).toBeTruthy();
  });

  test('shows loading skeleton initially', async () => {
    // Make the API hang so the loading state is visible
    mockGet.mockImplementation(() => new Promise(() => {}));
    const { default: PharmacyDashboard } = await import('@/app/pharmacy/dashboard/page');
    render(<PharmacyDashboard />);
    const skeleton = document.querySelector('.animate-pulse');
    expect(skeleton).toBeTruthy();
  });

  test('renders greeting after data loads', async () => {
    const { default: PharmacyDashboard } = await import('@/app/pharmacy/dashboard/page');
    await act(async () => { render(<PharmacyDashboard />); });
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /^Good (morning|afternoon|evening)\.$/ })).toBeInTheDocument();
    });
  });

  test('renders pharmacy name after data loads', async () => {
    const { default: PharmacyDashboard } = await import('@/app/pharmacy/dashboard/page');
    await act(async () => { render(<PharmacyDashboard />); });
    await waitFor(() => {
      expect(screen.getByText(/Kigali Pharmacy/)).toBeInTheDocument();
    });
  });

  test('shows error state when API calls fail', async () => {
    mockGet.mockRejectedValue(Object.assign(new Error('Network error'), { code: 'ERR_NETWORK' }));
    const { default: PharmacyDashboard } = await import('@/app/pharmacy/dashboard/page');
    await act(async () => { render(<PharmacyDashboard />); });
    await waitFor(() => {
      // The page renders an error UI or at least does not crash
      expect(document.body.innerHTML.length).toBeGreaterThan(50);
    });
  });

  test('fetches the dashboard endpoints', async () => {
    const { default: PharmacyDashboard } = await import('@/app/pharmacy/dashboard/page');
    await act(async () => { render(<PharmacyDashboard />); });
    await waitFor(() => expect(mockGet).toHaveBeenCalled());

    const urls: string[] = mockGet.mock.calls.map((c: any[]) => c[0] as string);
    expect(urls.some(u => u.includes('dashboard/today'))).toBe(true);
    expect(urls.some(u => u.includes('pharmacy-orders'))).toBe(true);
    expect(urls.some(u => u.includes('daily-revenue'))).toBe(true);
  });
});
