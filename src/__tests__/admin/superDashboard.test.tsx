import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { initI18n } from '../system-admin/kit';

jest.mock('next/link', () => ({ __esModule: true, default: ({ href, children, ...r }: any) => <a href={href} {...r}>{children}</a> }));
const mockGet = jest.fn();
jest.mock('@/lib/api', () => ({ __esModule: true, api: { get: (...a: unknown[]) => mockGet(...a) }, default: { get: (...a: unknown[]) => mockGet(...a) }, unwrapData: (d: any) => d }));

import Page from '@/app/super-admin/dashboard/page';

const NOW = Date.now();
const ago = (d: number) => new Date(NOW - d * 86_400_000 - 3_600_000).toISOString();
const comp = (done: number, total: number) => ({ requiredTotal: total, requiredAccepted: done, missing: [], pendingReview: [], rejectedOrExpired: [], complete: done === total });
const res = (data: unknown, headers: Record<string, string> = {}) => Promise.resolve({ data, headers });

function route(over: Record<string, unknown> = {}) {
  mockGet.mockImplementation((url: string) => {
    const table: Record<string, unknown> = {
      '/super-admin/pharmacies/pending': [{ id: 'p1', name: 'Pharmacy One', address: 'Kigali', createdAt: ago(4), documentCompleteness: comp(1, 3) }, { id: 'p2', name: 'Pharmacy Two', createdAt: ago(0), documentCompleteness: comp(3, 3) }],
      '/super-admin/hospitals/pending': { __h: { 'x-total-count': '7' }, body: [{ id: 'h1', name: 'Hospital One', address: 'Huye', createdAt: ago(1) }] },
      '/super-admin/branches/pending': [],
      '/super-admin/pharmacies': [{ id: 'p9', name: 'Old Approved', status: 'APPROVED', createdAt: ago(40), updatedAt: ago(1) }, { id: 'p8', name: 'Old Rejected', status: 'REJECTED', createdAt: ago(60), updatedAt: ago(5) }, { id: 'p1', name: 'Pharmacy One', status: 'PENDING', createdAt: ago(4) }],
      ...over,
    };
    const v: any = table[url];
    if (v instanceof Error) return Promise.reject(v);
    if (v && typeof v === 'object' && '__h' in v) return res(v.body, v.__h);
    return res(v);
  });
}
beforeAll(initI18n);
beforeEach(() => mockGet.mockReset());

describe('super admin dashboard: what needs me today', () => {
  it('shows what is waiting, how long, document chips, and links to the review pages', async () => {
    route();
    render(<Page />);
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    const tiles = await screen.findByTestId('needs-tiles');
    expect(within(tiles).getByText('Pharmacies').parentElement).toHaveTextContent('2');
    expect(within(tiles).getByText('Hospitals').parentElement).toHaveTextContent('7'); // from X-Total-Count
    expect(within(tiles).getByText('Longest wait').parentElement).toHaveTextContent('4 d');
    expect(within(tiles).getByText(/first decision within 2 days/)).toBeInTheDocument();
    expect(screen.getByText('1/3 documents')).toBeInTheDocument();
    expect(screen.getByText('3/3 documents')).toBeInTheDocument();
    expect(screen.getByText('Over target')).toBeInTheDocument(); // only the 4-day row
    expect(screen.getByRole('link', { name: 'Review documents: Pharmacy One' })).toHaveAttribute('href', '/super-admin/verification/PHARMACY/p1');
    expect(screen.getByRole('link', { name: 'Review documents: Hospital One' })).toHaveAttribute('href', '/super-admin/verification/HOSPITAL/h1');
    expect(screen.getByRole('link', { name: 'Verification queue' })).toHaveAttribute('href', '/super-admin/verification');
    expect(screen.getByText('Submitted today')).toBeInTheDocument();
  });

  it('lists recent decisions and never calls a system admin endpoint', async () => {
    route();
    render(<Page />);
    expect(await screen.findByText('Old Approved')).toBeInTheDocument();
    expect(screen.getByText('Old Rejected')).toBeInTheDocument();
    expect(screen.getByText('Approved')).toBeInTheDocument();
    expect(screen.getByText('Rejected')).toBeInTheDocument();
    const urls = mockGet.mock.calls.map((c) => c[0] as string);
    expect(urls.some((u) => u.includes('system-admin'))).toBe(false);
    expect(urls.some((u) => u === '/pharmacies')).toBe(false);
  });

  it('empty queues say so, and one failing list does not blank the page', async () => {
    const boom = Object.assign(new Error('x'), { response: { status: 500 } });
    route({ '/super-admin/pharmacies/pending': [], '/super-admin/hospitals/pending': [], '/super-admin/branches/pending': boom, '/super-admin/pharmacies': [] });
    render(<Page />);
    expect(await screen.findByText('This list did not load. Open the full page to try again.')).toBeInTheDocument();
    expect(screen.getAllByText('Nothing waiting').length).toBe(2);
    expect(screen.getByText('No decisions yet.')).toBeInTheDocument();
    // a failed list must not be reported as "up to date"
    expect(screen.queryByText('Nothing is waiting for review. You are up to date.')).not.toBeInTheDocument();
  });
});
