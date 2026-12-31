import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { api } from '@/lib/api';
import ErrorsPage from '@/app/system-admin/errors/page';
import { initI18n, apiErr } from './kit';

const mockReplace = jest.fn();
let mockSearch = '';
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(mockSearch),
}));
jest.mock('@/lib/api', () => ({ __esModule: true, api: { get: jest.fn() }, default: { get: jest.fn() } }));
const get = api.get as jest.Mock;
beforeAll(initI18n);
beforeEach(() => { jest.clearAllMocks(); get.mockReset(); mockSearch = ''; });

const ID = 'req-1234abcd';
const result = (over = {}) => ({
  requestId: ID,
  sentryUrl: 'https://sentry.io/organizations/o/issues/?query=requestId%3Areq-1234abcd',
  auditLogs: [{ id: 'a1', createdAt: '2026-12-24T10:00:00.000Z', action: 'ORDER_CREATE', outcome: 'FAILURE', actorRole: 'CASHIER', targetType: 'Order', targetId: 'o1' }],
  ...over,
});

describe('error lookup page', () => {
  it('validates the id and does not call the API when invalid', async () => {
    render(<ErrorsPage />);
    expect(screen.getByText(/Example: /)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Request id'), { target: { value: 'short' } });
    fireEvent.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('8 to 128 characters');
    fireEvent.change(screen.getByLabelText('Request id'), { target: { value: 'has space inside' } });
    fireEvent.click(screen.getByRole('button', { name: 'Look up' }));
    expect(screen.getByRole('alert')).toHaveTextContent('No spaces');
    expect(get).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('a valid submit updates the deep link', () => {
    render(<ErrorsPage />);
    fireEvent.change(screen.getByLabelText('Request id'), { target: { value: `  ${ID} ` } });
    fireEvent.click(screen.getByRole('button', { name: 'Look up' }));
    expect(mockReplace).toHaveBeenCalledWith(`/system-admin/errors?requestId=${ID}`);
  });

  it('?requestId= deep link loads results with a safe new-tab Sentry link and audit rows', async () => {
    mockSearch = `requestId=${ID}`;
    get.mockResolvedValue({ data: result() });
    render(<ErrorsPage />);
    const link = await screen.findByRole('link', { name: /Open in error tracker/ });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(link.getAttribute('href')).toMatch(/^https:\/\/sentry\.io\//);
    expect(get).toHaveBeenCalledWith('/system-admin/errors/lookup', { params: { requestId: ID } });
    expect(screen.getByText('ORDER_CREATE')).toBeInTheDocument();
    expect(screen.getByText('FAILURE')).toBeInTheDocument();
    expect(screen.getByText('Order · o1')).toBeInTheDocument();
  });

  it('null sentryUrl disables the button and explains why; empty audit rows say so', async () => {
    mockSearch = `requestId=${ID}`;
    get.mockResolvedValue({ data: result({ sentryUrl: null, auditLogs: [] }) });
    render(<ErrorsPage />);
    const btn = await screen.findByRole('button', { name: 'Open in error tracker' });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAccessibleDescription(/not connected to this server/);
    expect(screen.getByText(/No recorded actions carry this id/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /error tracker/ })).not.toBeInTheDocument();
  });

  it('rejects a non-https sentryUrl', async () => {
    mockSearch = `requestId=${ID}`;
    get.mockResolvedValue({ data: result({ sentryUrl: 'javascript:alert(1)' }) });
    render(<ErrorsPage />);
    expect(await screen.findByRole('button', { name: 'Open in error tracker' })).toBeDisabled();
  });

  it('copies the id to the clipboard', async () => {
    mockSearch = `requestId=${ID}`;
    get.mockResolvedValue({ data: result() });
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<ErrorsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Copy id' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(ID));
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument();
  });

  it('an invalid deep link shows validation and makes no request; 403/401/500 handled', async () => {
    mockSearch = 'requestId=bad';
    const a = render(<ErrorsPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('8 to 128');
    expect(get).not.toHaveBeenCalled();
    a.unmount();
    mockSearch = `requestId=${ID}`;
    get.mockRejectedValueOnce(apiErr(403));
    const b = render(<ErrorsPage />);
    expect(await screen.findByText('Not permitted')).toBeInTheDocument();
    b.unmount();
    get.mockRejectedValueOnce(apiErr(500));
    const c = render(<ErrorsPage />);
    expect(await screen.findByText('Could not load this view')).toBeInTheDocument();
    c.unmount();
    get.mockRejectedValueOnce(apiErr(401));
    render(<ErrorsPage />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/login'));
  });
});
