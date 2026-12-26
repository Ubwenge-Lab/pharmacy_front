import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, v?: string | Record<string, unknown>, o?: Record<string, unknown>) => (typeof v === 'string' ? v.replace(/\{\{(\w+)\}\}/g, (_m, k: string) => String(o?.[k] ?? '')) : key), i18n: { language: 'en' } }),
}));
jest.mock('@/lib/api', () => {
  const apiObj = { get: jest.fn(), post: jest.fn() };
  return { __esModule: true, default: apiObj, api: apiObj };
});
jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href }: any) => <a href={href}>{children}</a> }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { email: 'alice@patient.com', profile: { firstName: 'Alice' } } }) }));
jest.mock('next/dynamic', () => () => () => null);
jest.mock('@/services/pharmacies', () => ({ fetchPharmacyLocations: jest.fn().mockResolvedValue([]) }));

import api from '@/lib/api';
import OrdersPage from '@/app/patient/orders/page';
import PatientDashboard from '@/app/patient/dashboard/page';

const mockGet = api.get as jest.Mock;
const orders = (from: number, n: number, status = 'DELIVERED') =>
  Array.from({ length: n }, (_, i) => ({ id: `o${from + i}`, status, orderNumber: `N${from + i}`, createdAt: '2026-01-01T00:00:00Z', total: 100, pharmacy: { name: 'P' }, orderItems: [] }));

jest.setTimeout(30000);
beforeEach(() => mockGet.mockReset());

describe('patient orders page paging', () => {
  test('shows X-Total-Count as the total and appends the next page on Load more', async () => {
    mockGet
      .mockResolvedValueOnce({ data: orders(0, 10), headers: { 'x-total-count': '15', 'x-next-cursor': 'cur1' } })
      .mockResolvedValueOnce({ data: orders(10, 5), headers: { 'x-total-count': '15' } });
    render(<OrdersPage />);
    await waitFor(() => expect(screen.getByText('10 of 15 orders · newest first')).toBeInTheDocument());
    // total is exact, per-status counts are flagged as lower bounds
    expect(screen.getByText('All 15')).toBeInTheDocument();
    expect(screen.getByText('Completed 10+')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Load more orders' }));
    await waitFor(() => expect(screen.getByText('15 orders · newest first')).toBeInTheDocument());
    expect(mockGet.mock.calls[1]).toEqual(['/orders/my-orders', { params: { cursor: 'cur1' } }]);
    expect(screen.getByText('Completed 15')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more orders' })).toBeNull();
  });

  test('no Load more and exact counts when everything fits in one page', async () => {
    mockGet.mockResolvedValueOnce({ data: orders(0, 3), headers: { 'x-total-count': '3' } });
    render(<OrdersPage />);
    await waitFor(() => expect(screen.getByText('All 3')).toBeInTheDocument());
    expect(screen.getByText('Completed 3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more orders' })).toBeNull();
  });

  test('a failed Load more keeps the list and says so', async () => {
    mockGet
      .mockResolvedValueOnce({ data: orders(0, 10), headers: { 'x-total-count': '15', 'x-next-cursor': 'cur1' } })
      .mockRejectedValueOnce(new Error('net'));
    render(<OrdersPage />);
    await waitFor(() => screen.getByRole('button', { name: 'Load more orders' }));
    fireEvent.click(screen.getByRole('button', { name: 'Load more orders' }));
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(screen.getByText('10 of 15 orders · newest first')).toBeInTheDocument();
  });
});

describe('patient dashboard counters', () => {
  test('counts across all pages, not just the first 100', async () => {
    mockGet
      .mockResolvedValueOnce({ data: orders(0, 200, 'PENDING'), headers: { 'x-total-count': '260', 'x-next-cursor': 'c1' } })
      .mockResolvedValueOnce({ data: orders(200, 60, 'DELIVERED'), headers: { 'x-total-count': '260' } });
    render(<PatientDashboard />);
    // 2 order pages, then the next-appointment lookup
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(screen.getByText('200 orders are moving', { exact: false })).toBeInTheDocument());
    expect(mockGet.mock.calls[1]).toEqual(['/orders/my-orders', { params: { limit: 200, cursor: 'c1' } }]);
    expect(screen.getByText('60')).toBeInTheDocument(); // Completed fact
    expect(screen.queryByText('60+')).toBeNull();
  });

  test('flags a lower bound when pages remain after the cap', async () => {
    let n = 0;
    mockGet.mockImplementation(async () => ({ data: orders(n * 200, 200, 'DELIVERED'), headers: { 'x-total-count': '9000', 'x-next-cursor': `more${++n}` } }));
    render(<PatientDashboard />);
    await waitFor(() => expect(screen.getByText('2000+')).toBeInTheDocument());
    expect(mockGet.mock.calls.filter((c) => c[0] === '/orders/my-orders')).toHaveLength(10);
  });
});
