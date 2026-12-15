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
jest.mock('lucide-react', () => {
  const i = () => <span />;
  return { User: i, Mail: i, Phone: i, Calendar: i, Pencil: i };
});

jest.mock('@/lib/notify', () => ({ notifySuccess: jest.fn(), notifyError: jest.fn() }));

import api from '@/lib/api';
import { notifySuccess, notifyError } from '@/lib/notify';
import ReceptionistProfilePage from '@/app/hospital/receptionist/profile/page';

const mockGet = api.get as jest.Mock;

const PROFILE = {
  firstName: 'Alice', lastName: 'Kagabo', phone: '+250780000001', email: 'alice@test.com',
  department: 'Reception', jobTitle: 'Senior Receptionist', role: 'RECEPTIONIST',
  createdAt: '2024-01-15T08:00:00Z',
};

beforeEach(() => jest.clearAllMocks());

describe('ReceptionistProfilePage', () => {
  test('renders without crashing', () => {
    mockGet.mockReturnValue(new Promise(() => {}));
    expect(() => render(<ReceptionistProfilePage />)).not.toThrow();
  });

  test('shows loading skeleton while fetching', () => {
    mockGet.mockReturnValue(new Promise(() => {}));
    const { container } = render(<ReceptionistProfilePage />);
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
  });

  test('calls GET /hospitals/${id}/receptionist/profile on mount', async () => {
    mockGet.mockResolvedValue({ data: PROFILE });
    render(<ReceptionistProfilePage />);
    await waitFor(() => expect(mockGet).toHaveBeenCalledWith(expect.stringContaining('/receptionist/profile')));
  });

  test('renders receptionist profile info after load', async () => {
    mockGet.mockResolvedValue({ data: PROFILE });
    render(<ReceptionistProfilePage />);
    await waitFor(() => expect(screen.getByText('Alice Kagabo')).toBeInTheDocument());
    expect(screen.getByLabelText('First name')).toHaveValue('Alice');
    expect(screen.getByLabelText('Last name')).toHaveValue('Kagabo');
    expect(screen.getByLabelText('Phone number')).toHaveValue('+250780000001');
    expect(screen.getByLabelText('Department')).toHaveValue('Reception');
    expect(screen.getByLabelText('Email address')).toHaveValue('alice@test.com');
    expect(screen.getByText('15 Jan 2024')).toBeInTheDocument();
  });

  test('shows "Not recorded" for missing fields rather than invented values', async () => {
    mockGet.mockResolvedValue({ data: { email: 'x@test.com' } });
    render(<ReceptionistProfilePage />);
    await waitFor(() => expect(mockGet).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByText('Name').parentElement!.textContent).toContain('Not recorded'));
    expect(screen.getByText('Department', { selector: 'dt, p, span, div' }).parentElement!.textContent).toContain('Not recorded');
    expect(screen.getByText('Joined').parentElement!.textContent).toContain('Not recorded');
  });

  test('fields are disabled until Edit profile is clicked', async () => {
    mockGet.mockResolvedValue({ data: PROFILE });
    render(<ReceptionistProfilePage />);
    await waitFor(() => screen.getByText('Alice Kagabo'));
    expect(screen.getByLabelText('First name')).toBeDisabled();
    expect(screen.queryByText('Save changes')).toBeNull();
    fireEvent.click(screen.getByText('Edit profile'));
    expect(screen.getByLabelText('First name')).toBeEnabled();
    expect(screen.getByLabelText('Phone number')).toBeEnabled();
    expect(screen.getByLabelText('Email address')).toBeDisabled();
    expect(screen.getByText('Save changes')).toBeInTheDocument();
  });

  test('saving PATCHes the profile and toasts success', async () => {
    mockGet.mockResolvedValue({ data: PROFILE });
    (api.patch as jest.Mock).mockResolvedValue({ data: {} });
    render(<ReceptionistProfilePage />);
    await waitFor(() => screen.getByText('Alice Kagabo'));
    fireEvent.click(screen.getByText('Edit profile'));
    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: ' +250788888888 ' } });
    fireEvent.click(screen.getByText('Save changes'));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/hospitals/h1/receptionist/profile', {
      firstName: 'Alice', lastName: 'Kagabo', phone: '+250788888888', department: 'Reception',
    }));
    await waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Profile saved'));
    expect(screen.getByText('Edit profile')).toBeInTheDocument();
  });

  test('a failed save toasts an error and keeps editing', async () => {
    mockGet.mockResolvedValue({ data: PROFILE });
    (api.patch as jest.Mock).mockRejectedValue(new Error('boom'));
    render(<ReceptionistProfilePage />);
    await waitFor(() => screen.getByText('Alice Kagabo'));
    fireEvent.click(screen.getByText('Edit profile'));
    fireEvent.click(screen.getByText('Save changes'));
    await waitFor(() => expect(notifyError).toHaveBeenCalledWith(expect.any(Error), 'Profile could not be saved'));
    expect(notifySuccess).not.toHaveBeenCalled();
    expect(screen.getByText('Save changes')).toBeInTheDocument();
  });

  test('shows an error message with retry when API fails', async () => {
    mockGet.mockRejectedValue(new Error('Network error'));
    render(<ReceptionistProfilePage />);
    expect(await screen.findByText('Your profile did not load.')).toBeInTheDocument();
    expect(screen.queryByText('Edit profile')).toBeNull();
    mockGet.mockResolvedValue({ data: PROFILE });
    fireEvent.click(screen.getByText('Try again'));
    expect(await screen.findByText('Alice Kagabo')).toBeInTheDocument();
  });
});
