import React from 'react';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { api } from '@/lib/api';
import SetupPage from '@/app/system-admin/setup-check/page';
import { initI18n, apiErr } from './kit';

const mockReplace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: mockReplace, push: jest.fn() }), useSearchParams: () => new URLSearchParams() }));
jest.mock('@/lib/api', () => ({ __esModule: true, api: { get: jest.fn() }, default: { get: jest.fn() } }));
const get = api.get as jest.Mock;
beforeAll(initI18n);
beforeEach(() => { jest.clearAllMocks(); get.mockReset(); });

const good = {
  database: true, redis: false, documentStorage: true, emailProvider: true, sentry: true, otlp: false,
  jwt: { accessSecretOk: true, refreshSecretOk: false, secretsDiffer: true },
  flags: { appEnv: 'staging', enforceVerificationDocs: false, aiPrescriptionReading: true, geminiConfigured: false },
};

describe('setup check page', () => {
  it('summarises "N of M ready", groups rows and shows guidance only for items that are not ready', async () => {
    get.mockResolvedValue({ data: good });
    render(<SetupPage />);
    expect(await screen.findByText('Redis cache')).toBeInTheDocument();
    expect(screen.getByTestId('setup-summary')).toHaveTextContent('6 of 10 ready');
    expect(screen.getByText('Needs attention', { selector: '[data-testid="setup-summary"] ~ div span' })).toBeInTheDocument();
    for (const g of ['Required', 'Recommended', 'Optional']) expect(screen.getByRole('heading', { name: g })).toBeInTheDocument();
    // redis and log shipping are optional, the AI service is recommended: all "Not set up"
    expect(screen.getAllByText('Not set up').length).toBe(3);
    expect(screen.getByText(/Add the Redis connection setting/)).toBeInTheDocument();
    expect(screen.queryByText(/Check the database connection setting/)).not.toBeInTheDocument();
    // the weak refresh secret is required: alert pill and guidance
    const row = screen.getByTestId('setup-jwtRefresh');
    expect(within(row).getByText('Needs attention')).toBeInTheDocument();
    expect(within(row).getByText(/different long random value/)).toBeInTheDocument();
    expect(screen.getByText(/scans will fail/)).toBeInTheDocument();
    expect(screen.getByText('staging')).toBeInTheDocument();
  });

  it('puts the setting NAME next to each open item, copies it, and never prints a value', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    get.mockResolvedValue({ data: { ...good, variables: { redis: ['REDIS_URL'], otlp: ['not a name', 'super-secret-value-123'] } } });
    render(<SetupPage />);
    const redis = await screen.findByTestId('setup-redis');
    expect(within(redis).getByText('REDIS_URL')).toBeInTheDocument();
    fireEvent.click(within(redis).getByRole('button', { name: 'Copy the setting name REDIS_URL' }));
    expect(writeText).toHaveBeenCalledWith('REDIS_URL');
    expect(await within(redis).findByText('Copied')).toBeInTheDocument();
    // names the server sent that are not setting names are dropped; the built-in name is used instead
    const otlp = screen.getByTestId('setup-otlp');
    expect(within(otlp).getByText('OTEL_EXPORTER_OTLP_ENDPOINT')).toBeInTheDocument();
    expect(screen.queryByText(/super-secret-value-123/)).not.toBeInTheDocument();
    expect(screen.getByText('Only setting names are shown. Values are never displayed.')).toBeInTheDocument();
  });

  it('adds a video row when the server reports its provider, and the Re-check button reloads', async () => {
    get.mockResolvedValue({ data: { ...good, videoProvider: { name: 'jaas', configured: false } } });
    render(<SetupPage />);
    const video = await screen.findByTestId('setup-video');
    expect(within(video).getByText('Not set up')).toBeInTheDocument();
    expect(within(video).getByText('JAAS_APP_ID')).toBeInTheDocument();
    expect(screen.getByTestId('setup-summary')).toHaveTextContent('6 of 11 ready');
    expect(screen.getByText(/Last checked/)).toBeInTheDocument();
    const before = get.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Re-check' }));
    expect(get.mock.calls.length).toBe(before + 1);
  });

  it('tolerates a payload with missing sections', async () => {
    get.mockResolvedValue({ data: { database: true } });
    render(<SetupPage />);
    expect(await screen.findByText('Database')).toBeInTheDocument();
    expect(screen.getAllByText('Not reported').length).toBeGreaterThan(3);
  });

  it('error, 403 and 401 handling', async () => {
    get.mockRejectedValueOnce(apiErr(500));
    const a = render(<SetupPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this view');
    a.unmount();
    get.mockRejectedValueOnce(apiErr(403));
    const b = render(<SetupPage />);
    expect(await screen.findByText('Not permitted')).toBeInTheDocument();
    b.unmount();
    get.mockRejectedValueOnce(apiErr(401));
    render(<SetupPage />);
    await screen.findByRole('heading', { name: 'Setup check' });
    expect(mockReplace).toHaveBeenCalledWith('/login');
  });
});
