/**
 * OrderWorkbench (pharmacy + branch orders) and staff orders: GET /orders/pharmacy-orders is bounded
 * (newest 100 by default, limit up to 200, X-Next-Cursor / X-Total-Count).
 */
import React from 'react';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: string | Record<string, unknown>) => jest.requireActual('../helpers/i18nMock').translate(key, opts),
  }),
}));
jest.mock('@/lib/api', () => {
  const apiObj = { get: jest.fn(), patch: jest.fn() };
  return {
    __esModule: true,
    default: apiObj,
    unwrapData: jest.fn((d: any) => (Array.isArray(d) ? d : d?.data ?? [])),
  };
});
jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href }: any) => <a href={href}>{children}</a> }));
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock('@/components/shared/PrescriptionScanPanel', () => ({ __esModule: true, default: () => null }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { error: jest.fn(), success: jest.fn() } }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'PHARMACIST' } }) }));
jest.mock('@/hooks/useStaffPermissions', () => ({ useStaffPermissions: () => ({ can: () => true }) }));
jest.mock('@/components/shared/PermissionGate', () => ({ __esModule: true, default: ({ children }: any) => <>{children}</> }));

import api from '@/lib/api';
import OrderWorkbench from '@/components/workbench/OrderWorkbench';
import StaffOrdersPage from '@/app/staff/orders/page';

const mockGet = api.get as jest.Mock;
const orders = (from: number, n: number, status = 'PENDING') =>
  Array.from({ length: n }, (_, i) => ({
    id: `o${from + i}`, orderNumber: `ORD${String(from + i).padStart(5, '0')}`, status, total: 100,
    createdAt: new Date(Date.UTC(2026, 0, 1, 0, 0, 0) - (from + i) * 60000).toISOString(),
    patient: { firstName: 'P', lastName: `${from + i}` }, orderItems: [],
  }));
const listCalls = () => mockGet.mock.calls.filter((c) => c[0] === '/orders/pharmacy-orders');
function serve(pages: Array<{ data: unknown[]; headers?: Record<string, string> } | Error>) {
  let i = 0;
  mockGet.mockImplementation((url: string) => {
    if (url === '/orders/pharmacy-orders') {
      const p = pages[Math.min(i, pages.length - 1)];
      i += 1;
      return p instanceof Error ? Promise.reject(p) : Promise.resolve({ data: p.data, headers: p.headers ?? {} });
    }
    if (url === '/branches/my-branches') return Promise.resolve({ data: [] });
    return Promise.reject(new Error('detail'));
  });
}
const queueRows = () => screen.getAllByRole('button').filter((b) => /^#D0/.test(b.textContent ?? ''));

jest.setTimeout(30000);
beforeEach(() => mockGet.mockReset());

describe('OrderWorkbench paging', () => {
  test('small list: one request with limit=200, exact counts, no Load more', async () => {
    serve([{ data: orders(0, 3), headers: { 'x-total-count': '3' } }]);
    render(<OrderWorkbench title="Order Overview" listEndpoint="/orders/pharmacy-orders" loadBranches={false} />);
    await waitFor(() => expect(screen.getByText('End of orders - 3 of 3')).toBeInTheDocument());
    expect(listCalls()).toHaveLength(1);
    expect(listCalls()[0][1]).toMatchObject({ params: { limit: 200 } });
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
    expect(screen.getByText('3 of 3')).toBeInTheDocument();
    expect(screen.queryByText(/\d\+/)).toBeNull();
  });

  test('shows the true total, Load more appends the next page without duplicates', async () => {
    serve([
      { data: orders(0, 5), headers: { 'x-total-count': '8', 'x-next-cursor': 'c1' } },
      { data: orders(4, 4), headers: { 'x-total-count': '8' } }, // o4 repeats
    ]);
    render(<OrderWorkbench title="Order Overview" listEndpoint="/orders/pharmacy-orders" loadBranches={false} />);
    await waitFor(() => expect(screen.getByText('Loaded 5 of 8 orders (newest first)')).toBeInTheDocument());
    expect(screen.getAllByText('5+').length).toBeGreaterThan(0); // Open: lower bound while more remain
    expect(screen.getByText('5 of 8')).toBeInTheDocument();
    expect(queueRows()).toHaveLength(5);

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await waitFor(() => expect(screen.getByText('End of orders - 8 of 8')).toBeInTheDocument());
    expect(listCalls()[1][1]).toMatchObject({ params: { limit: 200, cursor: 'c1' } });
    expect(queueRows()).toHaveLength(8);
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  test('a failed Load more keeps the list and offers a retry', async () => {
    serve([
      { data: orders(0, 5), headers: { 'x-total-count': '8', 'x-next-cursor': 'c1' } },
      new Error('net'),
      { data: orders(5, 3), headers: { 'x-total-count': '8' } },
    ]);
    render(<OrderWorkbench title="Order Overview" listEndpoint="/orders/pharmacy-orders" loadBranches={false} />);
    await waitFor(() => screen.getByRole('button', { name: 'Load more' }));
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(queueRows()).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await waitFor(() => expect(screen.getByText('End of orders - 8 of 8')).toBeInTheDocument());
  });

  test('older server without paging headers: single page, no Load more', async () => {
    serve([{ data: orders(0, 4) }]);
    render(<OrderWorkbench title="Order Overview" listEndpoint="/orders/pharmacy-orders" loadBranches={false} />);
    await waitFor(() => expect(screen.getByText('End of orders - 4 of 4')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });
});

describe('staff orders paging', () => {
  test('true total, lower-bound counts, Load more appends without duplicates', async () => {
    serve([
      { data: orders(0, 3, 'COMPLETED'), headers: { 'x-total-count': '5', 'x-next-cursor': 'c1' } },
      { data: orders(2, 3, 'COMPLETED'), headers: { 'x-total-count': '5' } }, // o2 repeats
    ]);
    render(<StaffOrdersPage />);
    await waitFor(() => expect(screen.getByText('5')).toBeInTheDocument()); // Total = X-Total-Count
    expect(screen.getByText('3+')).toBeInTheDocument(); // Completed lower bound
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await waitFor(() => expect(screen.queryByText('3+')).toBeNull());
    expect(screen.queryByRole('button', { name: /Load more|Loading/ })).toBeNull();
    expect(listCalls()[1][1]).toMatchObject({ params: { limit: 200, cursor: 'c1' } });
    expect(screen.getAllByText('5').length).toBeGreaterThanOrEqual(2); // Total and Completed (exact, 5 not 6: o2 was not duplicated)
  });

  test('small list is unchanged', async () => {
    serve([{ data: orders(0, 2), headers: { 'x-total-count': '2' } }]);
    render(<StaffOrdersPage />);
    await waitFor(() => expect(listCalls()).toHaveLength(1));
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
    expect(screen.queryByText(/\d\+/)).toBeNull();
  });
});
