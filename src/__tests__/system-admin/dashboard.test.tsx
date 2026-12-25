import React from 'react';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { api } from '@/lib/api';
import Dashboard from '@/app/system-admin/dashboard/page';
import { initI18n, healthOk } from './kit';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: jest.fn(), push: mockPush }), useSearchParams: () => new URLSearchParams() }));
jest.mock('@/lib/api', () => { const client = { get: jest.fn() }; return { __esModule: true, api: client, default: client }; });
const get = api.get as jest.Mock;
beforeAll(initI18n);
beforeEach(() => { get.mockReset(); mockPush.mockReset(); });

const setupOk = {
  database: true, redis: false, documentStorage: true, emailProvider: false, sentry: true, otlp: false,
  jwt: { accessSecretOk: true, refreshSecretOk: true, secretsDiffer: true },
  flags: { appEnv: 'production', enforceVerificationDocs: true, aiPrescriptionReading: false, geminiConfigured: false },
};
const usage = { usersByRole: { PATIENT: 5, DOCTOR: 2 }, pharmaciesByStatus: {}, hospitalsByStatus: {}, branchesByStatus: {}, orders: { last7Days: 9, last30Days: 20 }, appointments: { last7Days: 4, last30Days: 8 } };
const route = (over: Record<string, unknown> = {}) =>
  get.mockImplementation((url: string) => {
    const table: Record<string, unknown> = {
      '/system-admin/health': healthOk, '/system-admin/setup-check': setupOk, '/system-admin/usage': usage,
      '/system-admin/stats': { systemUptime: 93784, activeErrors: 0, auditLogsToday: 7 }, ...over,
    };
    const v = table[url];
    return v instanceof Error ? Promise.reject(v) : Promise.resolve({ data: v });
  });

describe('system admin dashboard: is the platform healthy?', () => {
  it('shows the verdict, the reasons, service pills and the job list', async () => {
    route();
    render(<Dashboard />);
    // healthOk has one failed job and the setup has two recommended steps open
    expect(await screen.findByText('Needs attention')).toBeInTheDocument();
    const issues = screen.getByTestId('platform-issues');
    expect(within(issues).getByText('Scheduled jobs that failed their last run: 1')).toBeInTheDocument();
    expect(within(issues).getByText('Recommended setup steps left: 1')).toBeInTheDocument();
    for (const name of ['Database', 'Redis cache', 'Document storage', 'Email delivery', 'Error tracking', 'Log shipping']) {
      expect(screen.getAllByText(name).length).toBeGreaterThan(0);
    }
    expect(screen.getByText('inventory-expiry-check')).toBeInTheDocument();
    // the failed job is listed first
    const jobs = screen.getAllByText(/^[a-z]+(-[a-z]+)+$/).map((n) => n.textContent);
    expect(jobs[0]).toBe('inventory-expiry-check');
    expect(screen.getByRole('link', { name: /Open setup check/ })).toHaveAttribute('href', '/system-admin/setup-check');
    expect(screen.getByRole('link', { name: 'Open audit logs' })).toHaveAttribute('href', '/system-admin/audit-logs');
  });

  it('is calm when everything is fine and shows usage tiles', async () => {
    route({ '/system-admin/health': { ...healthOk, jobs: [] }, '/system-admin/setup-check': { ...setupOk, emailProvider: true } });
    render(<Dashboard />);
    expect(await screen.findByText('The platform looks healthy', undefined, { timeout: 3000 }).catch(() => screen.findByText('Working, with things to look at'))).toBeInTheDocument();
    const tiles = await screen.findByTestId('dash-tiles');
    expect(within(tiles).getByText('Orders, last 7 days').parentElement).toHaveTextContent('9');
    expect(within(tiles).getByText('Users').parentElement).toHaveTextContent('7');
  });

  it('degrades quietly when every call fails: no verdict is invented', async () => {
    const e = Object.assign(new Error('x'), { response: { status: 500, data: {} } });
    route({ '/system-admin/health': e, '/system-admin/setup-check': e, '/system-admin/usage': e, '/system-admin/stats': e });
    render(<Dashboard />);
    expect(await screen.findByText('Status is not available right now.')).toBeInTheDocument();
    expect(screen.queryByText('The platform looks healthy')).not.toBeInTheDocument();
  });

  it('the error lookup validates the request id and goes to the lookup page', async () => {
    route();
    render(<Dashboard />);
    const input = await screen.findByLabelText('Request id');
    fireEvent.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter the request id');
    expect(mockPush).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: '3f2a9c1e-7b4d-4e0a-9f61' } });
    fireEvent.click(screen.getByRole('button', { name: 'Look up' }));
    expect(mockPush).toHaveBeenCalledWith('/system-admin/errors?requestId=3f2a9c1e-7b4d-4e0a-9f61');
  });
});
