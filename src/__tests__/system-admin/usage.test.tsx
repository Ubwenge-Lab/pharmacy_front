import React from 'react';
import { render, screen } from '@testing-library/react';
import { api } from '@/lib/api';
import UsagePage from '@/app/system-admin/usage/page';
import { initI18n, apiErr } from './kit';

let mockRole = 'SYSTEM_ADMIN';
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { role: mockRole } }) }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace: jest.fn(), push: jest.fn() }), useSearchParams: () => new URLSearchParams() }));
jest.mock('@/lib/api', () => ({ __esModule: true, api: { get: jest.fn() }, default: { get: jest.fn() } }));
const get = api.get as jest.Mock;
beforeAll(initI18n);
beforeEach(() => { jest.clearAllMocks(); get.mockReset(); mockRole = 'SYSTEM_ADMIN'; });

const usage = {
  generatedAt: '2026-12-24T10:00:00.000Z',
  usersByRole: { PATIENT: 10, PHARMACY_OWNER: 2 },
  pharmaciesByStatus: { APPROVED: 2, REJECTED: 1 },
  hospitalsByStatus: {},
  branchesByStatus: { ACTIVE: 3 },
  orders: { last7Days: 4, last30Days: 20 },
  appointments: { last7Days: 0, last30Days: 7 },
  verificationDocumentsPendingReview: 5,
};

describe('usage page', () => {
  it('renders tiles, windows, stacks and empty groups; pending docs is text only for system admin', async () => {
    get.mockResolvedValue({ data: usage });
    render(<UsagePage />);
    expect(await screen.findByText('Users by role')).toBeInTheDocument();
    expect(screen.getByText('Patient')).toBeInTheDocument();
    expect(screen.getByText('Rejected')).toBeInTheDocument();
    expect(screen.getByText('Nothing recorded yet.')).toBeInTheDocument(); // hospitals
    expect(screen.getAllByText('Last 7 days')).toHaveLength(2);
    expect(screen.getByText('20')).toBeInTheDocument();
    expect(screen.getByText(/done by a super administrator/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /review queue/i })).not.toBeInTheDocument();
  });

  it('links to the verification queue only for a super admin', async () => {
    mockRole = 'SUPER_ADMIN';
    get.mockResolvedValue({ data: usage });
    render(<UsagePage />);
    const link = await screen.findByRole('link', { name: 'Open the review queue' });
    expect(link).toHaveAttribute('href', '/super-admin/verification');
  });

  it('tolerates missing fields and shows error/forbidden states', async () => {
    get.mockResolvedValueOnce({ data: {} });
    const a = render(<UsagePage />);
    expect(await screen.findByText('Users by role')).toBeInTheDocument();
    a.unmount();
    get.mockRejectedValueOnce(apiErr(503));
    const b = render(<UsagePage />);
    expect(await screen.findByText('Could not load this view')).toBeInTheDocument();
    b.unmount();
    get.mockRejectedValueOnce(apiErr(403));
    render(<UsagePage />);
    expect(await screen.findByText('Not permitted')).toBeInTheDocument();
  });
});
