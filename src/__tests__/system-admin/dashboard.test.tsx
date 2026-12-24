import React from 'react';
import { render, screen } from '@testing-library/react';
import { api } from '@/lib/api';
import Dashboard from '@/app/system-admin/dashboard/page';
import { initI18n, healthOk } from './kit';

jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'SYSTEM_ADMIN', profile: { firstName: 'Ada' } } }) }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { error: jest.fn() } }));
jest.mock('@/lib/api', () => { const client = { get: jest.fn() }; return { __esModule: true, api: client, default: client }; });
const get = (api.get as jest.Mock);
beforeAll(initI18n);
beforeEach(() => get.mockReset());

describe('overview health summary', () => {
  it('summarises database, redis and failed jobs and links to the full view', async () => {
    get.mockImplementation((url: string) => Promise.resolve({ data: url === '/system-admin/health' ? { ...healthOk, redis: 'unreachable' } : { systemUptime: 10, activeErrors: 0, auditLogsToday: 1 } }));
    render(<Dashboard />);
    expect(await screen.findByText('Database: OK')).toBeInTheDocument();
    expect(screen.getByText('Redis cache: Unreachable')).toBeInTheDocument();
    expect(screen.getByText('1 job(s) failed last run')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open full health view/ })).toHaveAttribute('href', '/system-admin/health');
  });
  it('degrades quietly when health is unavailable', async () => {
    get.mockImplementation((url: string) => (url === '/system-admin/health' ? Promise.reject(new Error('x')) : Promise.resolve({ data: {} })));
    render(<Dashboard />);
    expect(await screen.findByText('Health information is not available right now.')).toBeInTheDocument();
  });
});
