/**
 * branch/prescriptions and staff/prescriptions: GET /prescriptions/branch is bounded
 * (newest 100 by default, limit up to 200, X-Next-Cursor / X-Total-Count).
 */
import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: string | Record<string, unknown>) => jest.requireActual('../helpers/i18nMock').translate(key, opts),
  }),
}));
jest.mock('@/lib/api', () => {
  const apiObj = { get: jest.fn(), post: jest.fn(), put: jest.fn() };
  return { __esModule: true, default: apiObj, api: apiObj, unwrapData: (d: any) => (Array.isArray(d) ? d : d?.data ?? []) };
});
jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href }: any) => <a href={href}>{children}</a> }));
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock('react-hot-toast', () => {
  const fn = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() });
  return { __esModule: true, default: fn, toast: fn };
});
jest.mock('@/components/shell/PageHeader', () => ({
  __esModule: true,
  default: ({ title, lede, facts, actions }: any) => (
    <div><h1>{title}</h1>{lede ? <p>{lede}</p> : null}{(facts ?? []).map((f: any) => <span key={f.label}>{`${f.label}: ${f.value}`}</span>)}{actions}</div>
  ),
}));
jest.mock('@/components/shared/LoadingSpinner', () => ({ __esModule: true, default: () => <span>loading</span> }));
jest.mock('@/components/shared/PrescriptionScanPanel', () => ({ __esModule: true, default: () => null }));

import api from '@/lib/api';
import BranchRx from '@/app/branch/prescriptions/page';
import StaffRx from '@/app/staff/prescriptions/page';

const get = api.get as jest.Mock;
const rx = (from: number, n: number, status = 'PENDING') =>
  Array.from({ length: n }, (_, i) => ({
    id: `rx${from + i}`, status, aiProcessingStatus: null, fileName: `scan${from + i}.jpg`,
    createdAt: '2026-12-01T10:00:00Z',
    patient: { id: 'p', firstName: 'Pat', lastName: `N${from + i}`, phone: '+250' },
    prescriptionMedications: [],
  }));
const listCalls = () => get.mock.calls.filter((c) => c[0] === '/prescriptions/branch');
function serve(pages: Array<{ data: unknown[]; headers?: Record<string, string> }>) {
  let i = 0;
  get.mockImplementation((url: string) => {
    if (url === '/prescriptions/branch') {
      const p = pages[Math.min(i, pages.length - 1)];
      i += 1;
      return Promise.resolve({ data: p.data, headers: p.headers ?? {} });
    }
    return Promise.reject(new Error('detail'));
  });
}

jest.setTimeout(30000);
beforeEach(() => get.mockReset());

describe('branch prescription queue paging', () => {
  test('small list: limit=200, exact count, no Load more', async () => {
    serve([{ data: rx(0, 3), headers: { 'x-total-count': '3' } }]);
    render(<BranchRx />);
    await screen.findByText('Pat N0');
    expect(listCalls()).toHaveLength(1);
    expect(listCalls()[0][1]).toMatchObject({ params: { limit: 200 } });
    expect(screen.getByText('In this view: 3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  test('true total, Load more appends without duplicates, filter is kept in the cursor request', async () => {
    serve([
      { data: rx(0, 3), headers: { 'x-total-count': '5', 'x-next-cursor': 'c1' } },
      { data: rx(2, 3), headers: { 'x-total-count': '5' } }, // rx2 repeats
    ]);
    render(<BranchRx />);
    await screen.findByText('Pat N0');
    expect(screen.getByText('In this view: 5')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await screen.findByText('Pat N4');
    expect(screen.getAllByText(/^Pat N\d$/)).toHaveLength(5);
    expect(listCalls()[1][1]).toMatchObject({ params: { limit: 200, cursor: 'c1' } });
    expect(screen.queryByRole('button', { name: /Load more|Loading/ })).toBeNull();
  });

  test('status filter is sent as a param and restarts from the first page', async () => {
    serve([{ data: rx(0, 2) }]);
    render(<BranchRx />);
    await screen.findByText('Pat N0');
    fireEvent.click(screen.getByRole('tab', { name: 'Pending' }));
    await waitFor(() => expect(listCalls()).toHaveLength(2));
    expect(listCalls()[1][1]).toMatchObject({ params: { status: 'PENDING', limit: 200 } });
    expect(listCalls()[1][1].params.cursor).toBeUndefined();
  });

  test('older server without paging headers: one page, no Load more', async () => {
    serve([{ data: rx(0, 4) }]);
    render(<BranchRx />);
    await screen.findByText('Pat N3');
    expect(screen.getByText('In this view: 4')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });
});

describe('staff prescriptions paging', () => {
  test('lower-bound pending and true on-file count while more remain; exact after Load more', async () => {
    serve([
      { data: rx(0, 3), headers: { 'x-total-count': '5', 'x-next-cursor': 'c1' } },
      { data: rx(3, 2), headers: { 'x-total-count': '5' } },
    ]);
    render(<StaffRx />);
    await waitFor(() => expect(screen.getByText('3+ pending · 5 on file')).toBeInTheDocument());
    expect(listCalls()[0][1]).toMatchObject({ params: { limit: 200 } });
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await waitFor(() => expect(screen.getByText('5 pending · 5 on file')).toBeInTheDocument());
    expect(listCalls()[1][1]).toMatchObject({ params: { limit: 200, cursor: 'c1' } });
  });

  test('small list and missing headers: unchanged', async () => {
    serve([{ data: rx(0, 2) }]);
    render(<StaffRx />);
    await waitFor(() => expect(screen.getByText('2 pending · 2 on file')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });
});
