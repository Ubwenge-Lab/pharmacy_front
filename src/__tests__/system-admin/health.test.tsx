import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { api } from '@/lib/api';
import HealthPage from '@/app/system-admin/health/page';
import { initI18n, apiErr, healthOk } from './kit';

const mockReplace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: mockReplace, push: jest.fn() }), useSearchParams: () => new URLSearchParams() }));
jest.mock('@/lib/api', () => ({ __esModule: true, api: { get: jest.fn() }, default: { get: jest.fn() } }));

const get = api.get as jest.Mock;
beforeAll(initI18n);
beforeEach(() => { jest.clearAllMocks(); get.mockReset(); });

describe('system health page', () => {
  it('shows skeleton, then ok chips, jobs with duration, truncated error and never-run job', async () => {
    get.mockResolvedValue({ data: healthOk });
    render(<HealthPage />);
    expect(screen.getAllByRole('status', { name: 'Loading…' }).length).toBeGreaterThan(0);
    expect(await screen.findByText('audit-cleanup-job')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/system-admin/health', expect.anything());
    expect(screen.getByText('2.5 s')).toBeInTheDocument();
    expect(screen.getByText('Failed')).toBeInTheDocument();
    const err = screen.getByText(/^x+…$/);
    expect(err.textContent!.length).toBeLessThan(150);
    expect(screen.getByText('Not run yet')).toBeInTheDocument();
    expect(screen.getAllByText('1d 2h').length).toBeGreaterThan(0);
    expect(screen.getByText('abcdef123456')).toBeInTheDocument();
    expect(screen.getAllByText('OK').length).toBeGreaterThanOrEqual(3);
  });

  it('flags unreachable database/redis and tolerates missing fields', async () => {
    get.mockResolvedValue({ data: { database: { ok: false, latencyMs: null }, redis: 'unreachable' } });
    render(<HealthPage />);
    expect(await screen.findAllByText('Unreachable')).toHaveLength(2);
    expect(screen.getByText('This server did not report any scheduled jobs.')).toBeInTheDocument();
  });

  it('shows "Not configured" for redis', async () => {
    get.mockResolvedValue({ data: { ...healthOk, redis: 'not configured' } });
    render(<HealthPage />);
    expect(await screen.findByText('Not configured')).toBeInTheDocument();
  });

  it('refreshes manually and auto-refreshes every 30 s unless paused', async () => {
    jest.useFakeTimers();
    try {
      get.mockResolvedValue({ data: healthOk });
      render(<HealthPage />);
      await act(async () => { await Promise.resolve(); });
      expect(get).toHaveBeenCalledTimes(1);
      await act(async () => { jest.advanceTimersByTime(30_000); });
      expect(get).toHaveBeenCalledTimes(2);
      fireEvent.click(screen.getByRole('button', { name: 'Pause auto-refresh' }));
      await act(async () => { jest.advanceTimersByTime(90_000); });
      expect(get).toHaveBeenCalledTimes(2);
      fireEvent.click(screen.getByRole('button', { name: 'Refresh now' }));
      await act(async () => { await Promise.resolve(); });
      expect(get).toHaveBeenCalledTimes(3);
    } finally {
      jest.useRealTimers();
    }
  });

  it('shows an error state with retry', async () => {
    get.mockRejectedValueOnce(apiErr(500)).mockResolvedValueOnce({ data: healthOk });
    render(<HealthPage />);
    expect(await screen.findByText('Could not load this view')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('audit-cleanup-job')).toBeInTheDocument();
  });

  it('403 shows not permitted; 401 redirects to login', async () => {
    get.mockRejectedValueOnce(apiErr(403));
    const { unmount } = render(<HealthPage />);
    expect(await screen.findByText('Not permitted')).toBeInTheDocument();
    unmount();
    get.mockRejectedValueOnce(apiErr(401));
    render(<HealthPage />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/login'));
  });
});
