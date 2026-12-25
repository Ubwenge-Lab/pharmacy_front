import React from 'react';
import { render, screen, fireEvent, waitFor, within, renderHook } from '@testing-library/react';
import api from '@/lib/api';
import AuditLogsPage from '@/app/system-admin/audit-logs/page';
import { toAuditRow, matchesFilters, EMPTY_FILTERS, resetAuditRoute } from '@/lib/auditLogs';
import { en } from '@/lib/i18n/en';
import { fr } from '@/lib/i18n/fr';
import { rw } from '@/lib/i18n/rw';
import { initI18n } from './kit';
import { redirect } from 'next/navigation';
import { useSuperAdminNav, useSystemAdminNav } from '@/components/shell/portalNav';
import SuperAdminAuditMoved from '@/app/super-admin/audit/page';

jest.mock('next/navigation', () => ({ redirect: jest.fn(), usePathname: () => '/', useRouter: () => ({ push: jest.fn(), replace: jest.fn() }) }));

jest.mock('@/lib/api', () => ({ __esModule: true, api: { get: jest.fn() }, default: { get: jest.fn() } }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'SYSTEM_ADMIN' }, logout: jest.fn() }) }));
const get = api.get as jest.Mock;
beforeAll(initI18n);
beforeEach(() => { get.mockReset(); resetAuditRoute(); });

const row = (i: number, over: any = {}) => ({
  id: `id-${i}`,
  createdAt: '2026-12-24T10:15:00.000Z',
  action: i % 2 ? 'LOGIN_SUCCESS' : 'ORDER_CREATE',
  outcome: i % 3 ? 'SUCCESS' : 'FAILURE',
  actorId: `actor${i}-0000-1111-2222`,
  actorEmail: `person${i}@example.org`,
  actorRole: 'CASHIER',
  entity: 'Order',
  targetId: `target-${i}-abcdefghij`,
  ip: '10.9.8.7',
  metadata: { password: 'hunter2', token: 'SECRETTOKEN' },
  ...over,
});
// The bounded route: plain array, X-Total-Count, X-Next-Cursor while more rows exist.
const page = (from: number, n: number, total: number) => ({
  data: Array.from({ length: n }, (_, k) => row(from + k)),
  headers: { 'x-total-count': String(total), ...(from - 1 + n < total ? { 'x-next-cursor': `id-${from + n - 1}` } : {}) },
});

describe('system admin audit logs', () => {
  it('shows a skeleton, then rows (table and cards), and never the payload or IP', async () => {
    get.mockResolvedValueOnce(page(1, 3, 3));
    const { container } = render(<AuditLogsPage />);
    expect(screen.getByRole('status', { busy: true })).toBeInTheDocument();
    expect(await screen.findAllByText('actor1-0')).toHaveLength(2); // card + table row
    expect(container.textContent).not.toMatch(/hunter2|SECRETTOKEN|10\.9\.8\.7|@example\.org/);
    expect(screen.getByText('Showing 3 of 3')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
    // Kigali time: 10:15Z is 12:15 in Kigali
    expect(container.textContent).toMatch(/12:15/);
  });

  it('Load more sends X-Next-Cursor back as ?cursor= and stops when the list is complete', async () => {
    get.mockResolvedValueOnce(page(1, 50, 60)).mockResolvedValueOnce(page(51, 10, 60));
    render(<AuditLogsPage />);
    await screen.findByText('Showing 50 of 60');
    expect(get.mock.calls[0][0]).toBe('/system-admin/audit-logs');
    expect(get.mock.calls[0][1].params).toMatchObject({ limit: 50 });
    expect(get.mock.calls[0][1].params.cursor).toBeUndefined();
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await screen.findByText('Showing 60 of 60');
    expect(get.mock.calls[1][1].params).toMatchObject({ cursor: 'id-50' });
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  it('falls back to the deprecated /audit/logs (offset paging, { items, total }) when the new route is 404', async () => {
    const notFound = Object.assign(new Error('404'), { response: { status: 404 } });
    const legacyPage = (from: number, n: number, total: number) => ({ data: { items: Array.from({ length: n }, (_, k) => row(from + k)), total }, headers: {} });
    get.mockRejectedValueOnce(notFound).mockResolvedValueOnce(legacyPage(1, 50, 60)).mockResolvedValueOnce(legacyPage(51, 10, 60));
    render(<AuditLogsPage />);
    await screen.findByText('Showing 50 of 60');
    expect(get.mock.calls[1][0]).toBe('/audit/logs');
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    await screen.findByText('Showing 60 of 60');
    expect(get.mock.calls[2][0]).toBe('/audit/logs'); // remembered: no second probe of the new route
    expect(get.mock.calls[2][1].params).toMatchObject({ offset: 50 });
  });

  it('filters are sent to the API and Reset clears them', async () => {
    get.mockResolvedValue(page(1, 1, 1));
    render(<AuditLogsPage />);
    await screen.findAllByText('actor1-0');
    fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'LOGIN_SUCCESS' } });
    fireEvent.change(screen.getByLabelText('Entity'), { target: { value: 'Order' } });
    fireEvent.change(screen.getByLabelText('Actor ID'), { target: { value: 'actor1-0000' } });
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-12-31' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    expect(get.mock.calls[1][1].params).toMatchObject({ action: 'LOGIN_SUCCESS', entity: 'Order', actorId: 'actor1-0000', from: '2026-12-01', to: '2026-12-31' });
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(3));
    expect(get.mock.calls[2][1].params.action).toBeUndefined();
  });

  it('empty and error states', async () => {
    get.mockResolvedValueOnce({ data: [], headers: { 'x-total-count': '0' } });
    const { unmount } = render(<AuditLogsPage />);
    expect(await screen.findByText('No audit entries yet')).toBeInTheDocument();
    unmount();
    get.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce(page(1, 1, 1));
    render(<AuditLogsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load the audit logs.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect((await screen.findAllByText('actor1-0')).length).toBeGreaterThan(0);
  });
});

describe('audit row helpers', () => {
  it('drops payload fields and rows without an id', () => {
    const r = toAuditRow(row(1))!;
    expect(Object.keys(r)).not.toEqual(expect.arrayContaining(['metadata', 'ip', 'actorEmail']));
    expect(toAuditRow({ action: 'x' })).toBeNull();
  });
  it('client filters: actor text, date range in Kigali days', () => {
    const r = toAuditRow(row(1))!;
    expect(matchesFilters(r, { ...EMPTY_FILTERS, actor: 'ACTOR1-0000' })).toBe(true);
    expect(matchesFilters(r, { ...EMPTY_FILTERS, actor: 'nobody' })).toBe(false);
    expect(matchesFilters(r, { ...EMPTY_FILTERS, from: '2026-12-24', to: '2026-12-24' })).toBe(true);
    expect(matchesFilters(r, { ...EMPTY_FILTERS, from: '2026-12-25' })).toBe(false);
  });
});

describe('strings and navigation', () => {
  it('sysAdmin.audit exists in en, fr and rw with the same keys', () => {
    const keys = (o: any) => Object.keys(o.sysAdmin.audit).sort();
    expect(keys(fr)).toEqual(keys(en));
    expect(keys(rw)).toEqual(keys(en));
  });
});

describe('where the audit browser lives', () => {
  const hrefs = (nav: { groups: Array<{ items: Array<{ href: string }> }> }) => nav.groups.flatMap((g) => g.items.map((i) => i.href));

  it('is in the system admin nav and not in the super admin nav', () => {
    expect(hrefs(renderHook(() => useSystemAdminNav()).result.current)).toContain('/system-admin/audit-logs');
    const sup = hrefs(renderHook(() => useSuperAdminNav()).result.current);
    expect(sup).not.toContain('/super-admin/audit');
    expect(sup).toContain('/super-admin/verification');
  });

  it('the old super admin route redirects to the super admin dashboard', () => {
    SuperAdminAuditMoved();
    expect(redirect).toHaveBeenCalledWith('/super-admin/dashboard');
  });
});
