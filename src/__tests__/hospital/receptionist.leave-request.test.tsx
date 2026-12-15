import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, v?: string | Record<string, unknown>) => typeof v === 'string' ? v : key }),
}));
jest.mock('@/context/AuthContext', () => ({
  useAuth: jest.fn().mockReturnValue({
    user: { hospitalId: 'h1', id: 'user-1', firstName: 'Reception' },
    logout: jest.fn(),
  }),
}));
jest.mock('@/lib/api', () => {
  const apiObj = { get: jest.fn(), post: jest.fn(), patch: jest.fn() };
  return { __esModule: true, default: apiObj, api: apiObj, unwrapData: jest.fn((d: any) => Array.isArray(d) ? d : (d?.data ?? [])), authApi: { changePassword: jest.fn() } };
});
jest.mock('@/lib/notify', () => ({ notifySuccess: jest.fn(), notifyError: jest.fn() }));

import api from '@/lib/api';
import { notifySuccess, notifyError } from '@/lib/notify';
import ReceptionistLeaveRequestPage from '@/app/hospital/receptionist/leave-request/page';

const mockGet = api.get as jest.Mock;
const mockPost = api.post as jest.Mock;
const mockPatch = api.patch as jest.Mock;

const LEAVE = { id: 'l1', leaveType: 'Annual Leave', startDate: '2026-08-01', endDate: '2026-08-05', reason: 'Vacation', status: 'PENDING', createdAt: '2026-07-01T00:00:00Z' };
const openHistory = () => fireEvent.click(screen.getByText(/^History/));
const fillForm = () => {
  fireEvent.change(screen.getByLabelText('Leave type'), { target: { value: 'Annual Leave' } });
  fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-08-01' } });
  fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2026-08-05' } });
};

beforeEach(() => jest.clearAllMocks());

describe('ReceptionistLeaveRequestPage', () => {
  test('renders without crashing', () => {
    mockGet.mockReturnValue(new Promise(() => {}));
    expect(() => render(<ReceptionistLeaveRequestPage />)).not.toThrow();
  });

  test('shows loading placeholders in the header facts while fetching', () => {
    mockGet.mockReturnValue(new Promise(() => {}));
    render(<ReceptionistLeaveRequestPage />);
    expect(screen.getByText('Pending').parentElement!.textContent).toContain('-');
    openHistory();
    expect(document.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
  });

  test('calls GET /hospitals/${id}/receptionist/leaves on mount', async () => {
    mockGet.mockResolvedValue({ data: [] });
    render(<ReceptionistLeaveRequestPage />);
    await waitFor(() => expect(mockGet).toHaveBeenCalledWith(expect.stringContaining('/receptionist/leaves')));
  });

  test('leave balance is "Not recorded" and no hard-coded 14/8 days are shown', async () => {
    mockGet.mockResolvedValue({ data: [] });
    render(<ReceptionistLeaveRequestPage />);
    await waitFor(() => expect(screen.getByText('Pending').parentElement!.textContent).toContain('0'));
    expect(screen.getByText('Leave balance').parentElement!.textContent).toContain('Not recorded');
    expect(document.body.textContent).not.toMatch(/\b14\b/);
    expect(document.body.textContent).not.toMatch(/\b8 days\b/);
  });

  test('facts count requests by status from the API', async () => {
    mockGet.mockResolvedValue({ data: [LEAVE, { ...LEAVE, id: 'l2', status: 'APPROVED' }, { ...LEAVE, id: 'l3', status: 'APPROVED' }] });
    render(<ReceptionistLeaveRequestPage />);
    await waitFor(() => expect(screen.getByText('Approved').parentElement!.textContent).toContain('2'));
    expect(screen.getByText('Pending').parentElement!.textContent).toContain('1');
    expect(screen.getByText('History (3)')).toBeInTheDocument();
  });

  test('history shows empty state when there are no requests', async () => {
    mockGet.mockResolvedValue({ data: [] });
    render(<ReceptionistLeaveRequestPage />);
    await waitFor(() => expect(mockGet).toHaveBeenCalled());
    openHistory();
    expect(await screen.findByText('No leave requests yet.')).toBeInTheDocument();
  });

  test('validation toasts an error and does not POST when the form is incomplete', async () => {
    mockGet.mockResolvedValue({ data: [] });
    render(<ReceptionistLeaveRequestPage />);
    await waitFor(() => expect(mockGet).toHaveBeenCalled());
    fireEvent.click(screen.getByText('Submit request'));
    expect(notifyError).toHaveBeenCalledWith(null, 'Choose a leave type first.');
    fireEvent.change(screen.getByLabelText('Leave type'), { target: { value: 'Sick Leave' } });
    fireEvent.click(screen.getByText('Submit request'));
    expect(notifyError).toHaveBeenCalledWith(null, 'Choose a start and end date.');
    expect(mockPost).not.toHaveBeenCalled();
  });

  test('submitting POSTs the leave request, toasts success and refreshes history', async () => {
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
    render(<ReceptionistLeaveRequestPage />);
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(1));
    fillForm();
    expect(screen.getByText('5 days requested')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Reason (optional)'), { target: { value: ' Vacation ' } });
    mockGet.mockResolvedValue({ data: [LEAVE] });
    fireEvent.click(screen.getByText('Submit request'));
    await waitFor(() => expect(mockPost).toHaveBeenCalledWith('/hospitals/h1/receptionist/leaves', {
      leaveType: 'Annual Leave', startDate: '2026-08-01', endDate: '2026-08-05', reason: 'Vacation',
    }));
    await waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Leave request submitted'));
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Pending', { selector: 'span' })).toBeInTheDocument();
  });

  test('a failed submit toasts an error', async () => {
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockRejectedValue(new Error('nope'));
    render(<ReceptionistLeaveRequestPage />);
    await waitFor(() => expect(mockGet).toHaveBeenCalled());
    fillForm();
    fireEvent.click(screen.getByText('Submit request'));
    await waitFor(() => expect(notifyError).toHaveBeenCalledWith(expect.any(Error), 'Leave request could not be submitted'));
    expect(notifySuccess).not.toHaveBeenCalled();
  });

  test('cancelling a pending request PATCHes it and marks it Cancelled', async () => {
    mockGet.mockResolvedValue({ data: [LEAVE] });
    mockPatch.mockResolvedValue({ data: {} });
    render(<ReceptionistLeaveRequestPage />);
    await waitFor(() => expect(mockGet).toHaveBeenCalled());
    openHistory();
    fireEvent.click(await screen.findByText('Cancel'));
    await waitFor(() => expect(mockPatch).toHaveBeenCalledWith('/hospitals/h1/receptionist/leaves/l1'));
    await waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Leave request cancelled'));
    expect(await screen.findByText('Cancelled')).toBeInTheDocument();
  });

  test('shows an error with retry when API fails', async () => {
    mockGet.mockRejectedValue(new Error('Network error'));
    render(<ReceptionistLeaveRequestPage />);
    await waitFor(() => expect(mockGet).toHaveBeenCalled());
    openHistory();
    expect(await screen.findByText('Your leave requests did not load.')).toBeInTheDocument();
    expect(screen.getByText('Try again')).toBeInTheDocument();
  });
});
