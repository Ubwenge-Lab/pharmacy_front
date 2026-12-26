/**
 * Branch dashboard + branch analytics follow X-Next-Cursor on GET /orders/pharmacy-orders
 * (back-end bounds it to the newest 100 rows; max limit 200).
 */
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: string | Record<string, unknown>, extra?: Record<string, unknown>) => {
      const { translate } = jest.requireActual('../helpers/i18nMock');
      if (typeof opts === 'string') return translate(key, { defaultValue: opts, ...(extra ?? {}) });
      return translate(key, opts);
    },
  }),
}));
jest.mock('@/lib/api', () => {
  const apiObj = { get: jest.fn() };
  return {
    __esModule: true,
    default: apiObj,
    unwrapData: jest.fn((d: any) => (Array.isArray(d) ? d : d?.data ?? [])),
  };
});
jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href }: any) => <a href={href}>{children}</a> }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { firstName: 'Mia', branchName: 'Kimihurura' } }) }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { error: jest.fn(), success: jest.fn() } }));
jest.mock('recharts', () => {
  const Pass = ({ children }: any) => <div>{children}</div>;
  return { BarChart: Pass, Bar: Pass, XAxis: () => null, YAxis: () => null, CartesianGrid: () => null, Tooltip: () => null, ResponsiveContainer: Pass, Cell: () => null };
});

import api from '@/lib/api';
import BranchDashboardPage from '@/app/branch/dashboard/page';
import BranchAnalyticsPage from '@/app/branch/analytics/page';

const mockGet = api.get as jest.Mock;
const orders = (from: number, n: number, status = 'PENDING') =>
  Array.from({ length: n }, (_, i) => ({ id: `o${from + i}`, orderNumber: `N${from + i}`, status, total: 100, createdAt: '2026-01-01T00:00:00Z' }));

/** Routes by URL; the orders route is served from the supplied pages in order. */
function route(pages: Array<{ data: unknown[]; headers?: Record<string, string> }>) {
  let i = 0;
  mockGet.mockImplementation((url: string) => {
    if (url === '/orders/pharmacy-orders') {
      const p = pages[Math.min(i, pages.length - 1)];
      i += 1;
      return Promise.resolve({ data: p.data, headers: p.headers ?? {} });
    }
    return Promise.resolve({ data: {}, headers: {} });
  });
}
const orderCalls = () => mockGet.mock.calls.filter((c) => c[0] === '/orders/pharmacy-orders');

jest.setTimeout(30000);
beforeEach(() => mockGet.mockReset());

describe('branch dashboard paging', () => {
  test('small list: one request, exact counts, no note', async () => {
    route([{ data: orders(0, 3), headers: { 'x-total-count': '3' } }]);
    render(<BranchDashboardPage />);
    await waitFor(() => expect(screen.getAllByText('3 open')[0]).toBeInTheDocument());
    expect(orderCalls()).toHaveLength(1);
    expect(orderCalls()[0][1]).toMatchObject({ params: { limit: 200 } });
    expect(screen.queryByTestId('paging-note')).toBeNull();
    expect(screen.queryByText(/\d\+ open/)).toBeNull();
  });

  test('follows the cursor to a second page and counts both', async () => {
    route([
      { data: orders(0, 200), headers: { 'x-total-count': '250', 'x-next-cursor': 'c1' } },
      { data: orders(200, 50), headers: { 'x-total-count': '250' } },
    ]);
    render(<BranchDashboardPage />);
    await waitFor(() => expect(screen.getAllByText('250 open')[0]).toBeInTheDocument());
    expect(orderCalls()).toHaveLength(2);
    expect(orderCalls()[1][1]).toMatchObject({ params: { limit: 200, cursor: 'c1' } });
    expect(screen.queryByTestId('paging-note')).toBeNull();
  });

  test('stops at the 10-page cap and says the counts are partial', async () => {
    let n = 0;
    mockGet.mockImplementation((url: string) => {
      if (url !== '/orders/pharmacy-orders') return Promise.resolve({ data: {}, headers: {} });
      const from = n * 200;
      n += 1;
      return Promise.resolve({ data: orders(from, 200), headers: { 'x-total-count': '5000', 'x-next-cursor': `c${n}` } });
    });
    render(<BranchDashboardPage />);
    await waitFor(() => expect(screen.getByTestId('paging-note')).toBeInTheDocument());
    expect(orderCalls()).toHaveLength(10);
    expect(screen.getByTestId('paging-note')).toHaveTextContent('Showing the newest 2000 of 5000 orders.');
    expect(screen.getAllByText('2000+ open').length).toBeGreaterThan(0);
  });

  test('tolerates an older server without paging headers', async () => {
    route([{ data: orders(0, 4) }]);
    render(<BranchDashboardPage />);
    await waitFor(() => expect(screen.getAllByText('4 open')[0]).toBeInTheDocument());
    expect(orderCalls()).toHaveLength(1);
    expect(screen.queryByTestId('paging-note')).toBeNull();
  });
});

describe('branch analytics paging', () => {
  test('small list is unchanged', async () => {
    route([{ data: [...orders(0, 2, 'COMPLETED'), ...orders(2, 2)], headers: { 'x-total-count': '4' } }]);
    render(<BranchAnalyticsPage />);
    await waitFor(() => expect(screen.getByText('2 (50%)')).toBeInTheDocument());
    expect(screen.getByText(/4 orders counted/)).toBeInTheDocument();
    expect(screen.queryByTestId('paging-note')).toBeNull();
  });

  test('two pages are combined and the Orders figure is the true total', async () => {
    route([
      { data: orders(0, 200, 'COMPLETED'), headers: { 'x-total-count': '230', 'x-next-cursor': 'c1' } },
      { data: orders(200, 30, 'COMPLETED'), headers: { 'x-total-count': '230' } },
    ]);
    render(<BranchAnalyticsPage />);
    await waitFor(() => expect(screen.getByText('230 (100%)')).toBeInTheDocument());
    expect(screen.queryByTestId('paging-note')).toBeNull();
  });

  test('cap reached: lower-bound figures and a note', async () => {
    let n = 0;
    mockGet.mockImplementation(() => {
      const from = n * 200;
      n += 1;
      return Promise.resolve({ data: orders(from, 200, 'COMPLETED'), headers: { 'x-total-count': '3000', 'x-next-cursor': `c${n}` } });
    });
    render(<BranchAnalyticsPage />);
    await waitFor(() => expect(screen.getByTestId('paging-note')).toBeInTheDocument());
    expect(mockGet).toHaveBeenCalledTimes(10);
    expect(screen.getByText('2000+ (100%)')).toBeInTheDocument();
    expect(screen.getByText('3000')).toBeInTheDocument();
    expect(screen.getByText(/2000\+ orders counted/)).toBeInTheDocument();
  });

  test('missing headers (older server) behave like a single exact page', async () => {
    route([{ data: orders(0, 3, 'COMPLETED') }]);
    render(<BranchAnalyticsPage />);
    await waitFor(() => expect(screen.getByText('3 (100%)')).toBeInTheDocument());
    expect(screen.queryByTestId('paging-note')).toBeNull();
  });
});
