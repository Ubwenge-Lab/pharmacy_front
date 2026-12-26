import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import api from '@/lib/api';
import RevenueTrend from '@/components/super-admin/RevenueTrend';
import { initI18n } from '../verification/testkit';

jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: jest.fn() } }));
const get = api.get as jest.Mock;

beforeAll(initI18n);
beforeEach(() => jest.clearAllMocks());

const good = {
  totalRevenue: 4500,
  transactionCount: 6,
  revenueByDate: { '2026-12-01': 1000, '2026-12-02': 1500, '2026-12-03': 2000 },
};

describe('RevenueTrend', () => {
  it('shows a skeleton, then a named chart with the latest point', async () => {
    get.mockResolvedValue({ data: good });
    render(<RevenueTrend />);
    expect(screen.getByRole('status', { name: 'Loading revenue trend' })).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: /Revenue per day, last 30 days/ })).toBeInTheDocument();
    expect(screen.getAllByText(/2,000 RWF/).length).toBeGreaterThan(0);
    expect(get).toHaveBeenCalledWith(
      '/super-admin/revenue',
      expect.objectContaining({ params: expect.objectContaining({ startDate: expect.any(String), endDate: expect.any(String) }) }),
    );
  });

  it('refetches with a new range when the period changes', async () => {
    get.mockResolvedValue({ data: good });
    render(<RevenueTrend />);
    await screen.findByRole('img');
    fireEvent.click(screen.getByRole('button', { name: '7 days' }));
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('button', { name: '7 days' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '30 days' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('offers a table alternative with the same numbers', async () => {
    get.mockResolvedValue({ data: good });
    render(<RevenueTrend />);
    await screen.findByRole('img');
    fireEvent.click(screen.getByRole('button', { name: 'Show as table' }));
    expect(screen.getByRole('table', { name: /Revenue per day/ })).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(4);
    fireEvent.click(screen.getByRole('button', { name: 'Show as chart' }));
    expect(screen.getByRole('img')).toBeInTheDocument();
  });

  it('shows "Not enough data yet" with fewer than two points', async () => {
    get.mockResolvedValue({ data: { revenueByDate: { '2026-12-01': 1000 } } });
    render(<RevenueTrend />);
    expect(await screen.findByText('Not enough data yet')).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('treats a malformed (concatenated) series as empty, not as a crash', async () => {
    get.mockResolvedValue({ data: { totalRevenue: 5, revenueByDate: { '2026-12-01': '01000.002500.00', '2026-12-02': '0500' } } });
    render(<RevenueTrend />);
    expect(await screen.findByText('Not enough data yet')).toBeInTheDocument();
  });

  it('copes with a payload missing totals and count', async () => {
    get.mockResolvedValue({ data: { revenueByDate: { '2026-12-01': 10, '2026-12-02': 20 } } });
    render(<RevenueTrend />);
    expect(await screen.findByRole('img')).toBeInTheDocument();
    expect(screen.queryByText('Period total')).toBeNull();
  });

  it('shows an error with retry when the request fails', async () => {
    get.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce({ data: good });
    render(<RevenueTrend />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the revenue trend.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('img')).toBeInTheDocument();
  });

  it('names no payment provider', async () => {
    get.mockResolvedValue({ data: good });
    const { container } = render(<RevenueTrend />);
    await screen.findByRole('img');
    expect(container.textContent).not.toMatch(/mtn|momo|airtel|mobile money|stripe|visa|paypal/i);
  });
});
