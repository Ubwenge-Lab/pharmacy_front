import React from 'react';
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react';

const mockGet = jest.fn();
jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: (...a: unknown[]) => mockGet(...a) } }));
jest.mock('react-i18next', () => {
  const { en } = jest.requireActual('@/lib/i18n/en');
  const look = (k: string): string | undefined => k.split('.').reduce((o: any, p) => (o == null ? o : o[p]), en as any);
  return {
    useTranslation: () => ({
      t: (k: string, o?: any, o2?: any) => {
        const base = look(k) ?? (typeof o === 'string' ? o : undefined) ?? k;
        const vars = typeof o === 'object' ? o : o2;
        return String(base).replace(/\{\{(\w+)\}\}/g, (_: string, n: string) => String(vars?.[n] ?? ''));
      },
    }),
  };
});
jest.mock('next/link', () => ({ __esModule: true, default: ({ href, children, ...r }: any) => <a href={href} {...r}>{children}</a> }));

import PendingApplicationsPage from '@/components/super-admin/PendingApplicationsPage';
import { normalizeBranch, normalizeHospital, readRows } from '@/lib/pendingApplications';

const comp = { requiredTotal: 3, requiredAccepted: 2, missing: ['LICENSE'], pendingReview: [], rejectedOrExpired: [], complete: false };

describe('normalizers', () => {
  it('reads a branch row', () => {
    expect(normalizeBranch({ id: 'b1', name: 'Remera', branchStatus: 'INVITED', manager: { email: 'm@x.rw' }, pharmacy: { name: 'Ubuzima' }, createdAt: '2026-12-01T00:00:00Z' })).toMatchObject({
      id: 'b1', name: 'Remera', contact: 'm@x.rw', parent: 'Ubuzima', status: 'INVITED',
    });
  });
  it('reads a hospital row and tolerates missing fields', () => {
    expect(normalizeHospital({ id: 'h1', name: 'CHUK', address: 'KN 4 Ave', status: 'PENDING' })).toMatchObject({ parent: 'KN 4 Ave', status: 'PENDING' });
    expect(normalizeHospital({ id: 'h2' })).toMatchObject({ name: 'Unnamed hospital', parent: '' });
  });
  it('readRows takes arrays or { data } and drops junk', () => {
    expect(readRows([{ id: 'a' }, null, {}])).toHaveLength(1);
    expect(readRows({ data: [{ id: 'a' }] })).toHaveLength(1);
    expect(readRows('x')).toEqual([]);
  });
});

describe.each([
  ['BRANCH', '/super-admin/branches/pending', 'Branch applications'],
  ['HOSPITAL', '/super-admin/hospitals/pending', 'Hospital applications'],
] as const)('pending %s list', (kind, endpoint, title) => {
  beforeEach(() => mockGet.mockReset());

  it('shows the chip, the sentence and a Review documents link per row; no chip when absent', async () => {
    mockGet.mockResolvedValue({ data: [
      { id: 'r1', name: 'Alpha', branchStatus: 'PENDING', status: 'PENDING', documentCompleteness: comp },
      { id: 'r2', name: 'Beta', branchStatus: 'INVITED', status: 'PENDING' },
    ] });
    render(<PendingApplicationsPage kind={kind} />);
    await screen.findByText('Alpha');
    expect(mockGet.mock.calls[0][0]).toBe(endpoint);
    expect(screen.getByRole('heading', { name: title })).toBeTruthy();
    const chips = screen.getAllByTestId('doc-completeness');
    expect(chips).toHaveLength(1);
    expect(within(chips[0]).getByText('2/3 documents')).toBeTruthy();
    expect(within(chips[0]).getByText(/2 of 3 required documents accepted; 1 not uploaded/)).toBeTruthy();
    const links = screen.getAllByRole('link', { name: /Review documents/ });
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute('href', `/super-admin/verification/${kind}/r1`);
  });

  it('shows the empty state', async () => {
    mockGet.mockResolvedValue({ data: [] });
    render(<PendingApplicationsPage kind={kind} />);
    await screen.findByText('Nothing waiting for review');
  });

  it('shows a skeleton first, then an error with retry', async () => {
    mockGet.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce({ data: [{ id: 'r1', name: 'Alpha' }] });
    render(<PendingApplicationsPage kind={kind} />);
    await screen.findByText('The list did not load');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByText('Alpha');
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(2));
  });
});

describe('hospital paging headers', () => {
  beforeEach(() => mockGet.mockReset());
  it('shows the server total and loads more with the cursor', async () => {
    mockGet
      .mockResolvedValueOnce({ data: [{ id: 'h1', name: 'First' }], headers: { 'x-total-count': '2', 'x-next-cursor': 'h1' } })
      .mockResolvedValueOnce({ data: [{ id: 'h2', name: 'Second' }], headers: { 'x-total-count': '2' } });
    render(<PendingApplicationsPage kind="HOSPITAL" />);
    await screen.findByText('First');
    expect(screen.getByText('Showing 1 of 2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await screen.findByText('Second');
    expect(mockGet).toHaveBeenLastCalledWith('/super-admin/hospitals/pending', { params: { cursor: 'h1' } });
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });
});
