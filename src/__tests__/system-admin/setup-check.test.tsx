import React from 'react';
import { render, screen, within } from '@testing-library/react';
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
  it('shows ready/not-set-up rows with plain guidance only for false items', async () => {
    get.mockResolvedValue({ data: good });
    render(<SetupPage />);
    expect(await screen.findByText('Redis cache')).toBeInTheDocument();
    expect(screen.getAllByText('Ready').length).toBeGreaterThanOrEqual(5);
    expect(screen.getAllByText('Not set up').length).toBe(2); // redis, otlp
    expect(screen.getByText(/Add the Redis connection setting/)).toBeInTheDocument();
    expect(screen.queryByText(/Check the database connection setting/)).not.toBeInTheDocument();
    // jwt refresh weak → required styling & guidance
    expect(screen.getByText('Needs attention')).toBeInTheDocument();
    expect(screen.getByText(/different long random value/)).toBeInTheDocument();
    expect(screen.getByText(/scans will fail/)).toBeInTheDocument();
    expect(screen.getByText('staging')).toBeInTheDocument();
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
