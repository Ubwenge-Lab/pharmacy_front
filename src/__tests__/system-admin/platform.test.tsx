import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { api } from '@/lib/api';
import PlatformHealth from '@/components/system-admin/PlatformHealth';
import { initI18n, apiErr } from './kit';

const mockReplace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: mockReplace, push: jest.fn() }) }));
jest.mock('@/lib/api', () => { const client = { get: jest.fn() }; return { __esModule: true, api: client, default: client }; });
const get = api.get as jest.Mock;

const NOW = '2026-12-28T06:00:00.000Z';
const health = {
  api: { version: 'abc', appEnv: 'production', uptimeSeconds: 5 }, database: { ok: true, latencyMs: 12 }, redis: 'not configured', migrations: { applied: 1, latest: 'x' },
  jobs: [{ jobName: 'appointment-reminders', lastRun: { startedAt: NOW, finishedAt: NOW, ok: true, errorMessage: null }, nextRunAt: null }],
};
const setup = {
  database: true, redis: false, documentStorage: true, emailProvider: true, sentry: true, otlp: false,
  videoProvider: { name: 'jitsi-public', configured: true },
  jwt: { accessSecretOk: true, refreshSecretOk: true, secretsDiffer: true },
  flags: { aiPrescriptionReading: false, geminiConfigured: false },
};
const audit = [
  { id: 'a1', createdAt: NOW, action: 'LOGIN', outcome: 'FAILURE', actorId: 'secret-actor', actorRole: 'PATIENT', entity: 'User', targetId: 'victim@example.org' },
  { id: 'a2', createdAt: NOW, action: 'X', outcome: 'SUCCESS' },
];
const serve = (over: Record<string, unknown> = {}) =>
  get.mockImplementation((url: string) => {
    const table: Record<string, unknown> = { '/system-admin/health': health, '/system-admin/setup-check': setup, '/system-admin/audit-logs': audit, ...over };
    const v = table[url];
    if (v instanceof Error) return Promise.reject(v);
    return Promise.resolve({ data: v, headers: {} });
  });

let visibility: 'visible' | 'hidden' = 'visible';
beforeAll(initI18n);
beforeEach(() => {
  jest.clearAllMocks(); get.mockReset(); visibility = 'visible';
  jest.useFakeTimers({ now: new Date('2026-12-28T07:00:00Z'), doNotFake: ['performance'] });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
});
afterEach(() => { jest.useRealTimers(); delete process.env.NEXT_PUBLIC_SENTRY_URL; delete process.env.NEXT_PUBLIC_GRAFANA_URL; });

const flush = async () => { await act(async () => { await Promise.resolve(); }); };

describe('platform health (phone view)', () => {
  it('shows one status line and a card per check with the setup-check labels, and no personal data', async () => {
    serve();
    render(<PlatformHealth />);
    expect(await screen.findByTestId('platform-status')).toHaveAttribute('data-level', 'good');
    expect(screen.getByRole('heading', { name: 'All good' })).toBeInTheDocument();
    for (const id of ['api', 'database', 'redis', 'storage', 'email', 'push', 'errors', 'logs', 'reminder', 'failures']) {
      expect(screen.getByTestId(`card-${id}`)).toBeInTheDocument();
    }
    expect(screen.getByTestId('card-redis')).toHaveTextContent('Not set up');
    expect(screen.getByTestId('card-logs')).toHaveTextContent('Not set up');
    expect(screen.getByTestId('card-storage')).toHaveTextContent('Ready');
    expect(screen.getByTestId('card-push')).toHaveTextContent('Not reported');
    expect(screen.getByTestId('card-reminder')).toHaveTextContent('OK');
    expect(screen.getByTestId('card-failures')).toHaveTextContent('1');
    expect(document.body.textContent).not.toMatch(/victim@example\.org|secret-actor/);
  });

  it('says Needs attention when a recommended step is open and Down when the server fails', async () => {
    serve({ '/system-admin/setup-check': { ...setup, emailProvider: false } });
    const first = render(<PlatformHealth />);
    expect(await screen.findByRole('heading', { name: 'Needs attention' })).toBeInTheDocument();
    first.unmount();
    serve({ '/system-admin/health': apiErr(500), '/system-admin/setup-check': apiErr(500), '/system-admin/audit-logs': apiErr(500) });
    render(<PlatformHealth />);
    expect(await screen.findByRole('heading', { name: 'Down' })).toBeInTheDocument();
  });

  it('401 goes to login; 403 shows the not-permitted notice', async () => {
    serve({ '/system-admin/health': apiErr(401) });
    const a = render(<PlatformHealth />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/login'));
    a.unmount();
    serve({ '/system-admin/health': apiErr(403) });
    render(<PlatformHealth />);
    expect(await screen.findByText('Not permitted')).toBeInTheDocument();
  });

  it('refreshes by button, every 60 s while visible, and never while hidden', async () => {
    serve();
    render(<PlatformHealth />);
    await screen.findByTestId('platform-status');
    const calls = () => get.mock.calls.filter((c) => c[0] === '/system-admin/health').length;
    expect(calls()).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await flush();
    expect(calls()).toBe(2);
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(calls()).toBe(3);
    visibility = 'hidden';
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    await act(async () => { jest.advanceTimersByTime(5 * 60_000); });
    expect(calls()).toBe(3);
    visibility = 'visible';
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    await flush();
    expect(calls()).toBe(4);
  });

  it('hides quick links when the settings are unset, shows https ones as plain external links', async () => {
    serve();
    const a = render(<PlatformHealth />);
    await screen.findByTestId('platform-status');
    expect(screen.queryByText('Quick links')).not.toBeInTheDocument();
    a.unmount();
    process.env.NEXT_PUBLIC_SENTRY_URL = 'https://sentry.io/organizations/ubwenge-lab/';
    process.env.NEXT_PUBLIC_GRAFANA_URL = 'http://insecure.example';
    render(<PlatformHealth />);
    const link = await screen.findByRole('link', { name: /Error tracker \(Sentry\)/ });
    expect(link).toHaveAttribute('href', 'https://sentry.io/organizations/ubwenge-lab/');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(screen.queryByRole('link', { name: /Grafana/ })).not.toBeInTheDocument();
  });

  it('looks up a request id and shows only external links and a count', async () => {
    serve({ '/system-admin/errors/lookup': { requestId: 'req-1234abcd', sentryUrl: 'https://sentry.io/x', grafanaLogsUrl: 'https://g.example/logs', auditLogs: [{ id: '1', targetId: 'victim@example.org' }] } });
    render(<PlatformHealth />);
    await screen.findByTestId('platform-status');
    fireEvent.change(screen.getByLabelText('Request id'), { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('8 to 128');
    fireEvent.change(screen.getByLabelText('Request id'), { target: { value: 'req-1234abcd' } });
    fireEvent.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByTestId('lookup-result')).toHaveTextContent('1 recorded action(s)');
    expect(get).toHaveBeenCalledWith('/system-admin/errors/lookup', { params: { requestId: 'req-1234abcd' } });
    expect(screen.getByRole('link', { name: /Open in error tracker/ })).toHaveAttribute('href', 'https://sentry.io/x');
    expect(screen.getByRole('link', { name: /Open the logs/ })).toHaveAttribute('href', 'https://g.example/logs');
    expect(screen.queryByRole('link', { name: /Open the trace/ })).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain('victim@example.org');
  });
});
