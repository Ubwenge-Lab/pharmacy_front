import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockPush = jest.fn();
const mockEnd = jest.fn();
const mockAuth: { user: { requiresPasswordChange?: boolean; role: string } } = { user: { requiresPasswordChange: true, role: 'PHARMACIST' } };
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }), useSearchParams: () => new URLSearchParams('') }));
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ ...mockAuth, endSessionAfterPasswordChange: mockEnd, updateUser: jest.fn(), login: jest.fn() }),
}));
jest.mock('react-hot-toast', () => {
  const fn = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() });
  return { __esModule: true, default: fn, toast: fn };
});
const mockChange = jest.fn();
jest.mock('@/lib/api', () => ({ __esModule: true, default: {}, api: {}, authApi: { changePassword: (...a: unknown[]) => mockChange(...a) } }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: jest.requireActual('../helpers/i18nMock').translate, i18n: { language: 'en' } }),
}));

import toast from 'react-hot-toast';
import StaffChangePasswordPage from '@/app/staff/change-password/page';
import BranchChangePasswordPage from '@/app/branch/change-password/page';
import ReceptionistChangePasswordPage from '@/app/hospital/receptionist/change-password/page';
import LoginForm from '@/app/login/LoginForm';
import { setLoginNotice, takeLoginNotice } from '@/lib/auth';

async function changePassword() {
  const inputs = Array.from(document.querySelectorAll('input[type="password"]'));
  fireEvent.change(inputs[0], { target: { value: 'Temp#1234' } });
  fireEvent.change(inputs[1], { target: { value: 'NewPass#1234' } });
  fireEvent.change(inputs[2], { target: { value: 'NewPass#1234' } });
  fireEvent.submit(inputs[0].closest('form') as HTMLFormElement);
  await waitFor(() => expect(mockChange).toHaveBeenCalled());
}

beforeEach(() => { jest.clearAllMocks(); mockChange.mockResolvedValue({}); sessionStorage.clear(); });

describe.each([
  ['pharmacy staff', StaffChangePasswordPage, '/staff/dashboard'],
  ['branch manager', BranchChangePasswordPage, '/branch/dashboard'],
])('%s first-login password change', (_name, Page, dashboard) => {
  test('ends the session and does not open the dashboard', async () => {
    mockAuth.user = { requiresPasswordChange: true, role: 'PHARMACIST' };
    render(<Page />);
    expect(screen.getByText(/signed out and asked to sign in again/i)).toBeInTheDocument();
    await changePassword();
    await waitFor(() => expect(mockEnd).toHaveBeenCalledTimes(1));
    expect(mockPush).not.toHaveBeenCalledWith(dashboard);
    expect((toast.success as jest.Mock)).not.toHaveBeenCalled();
  });

  test('a voluntary change later keeps the session and goes to the dashboard', async () => {
    mockAuth.user = { requiresPasswordChange: false, role: 'PHARMACIST' };
    render(<Page />);
    await changePassword();
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(dashboard));
    expect(mockEnd).not.toHaveBeenCalled();
  });
});

describe('hospital receptionist change password', () => {
  test('forced: ends the session', async () => {
    mockAuth.user = { requiresPasswordChange: true, role: 'RECEPTIONIST' };
    render(<ReceptionistChangePasswordPage />);
    await changePassword();
    await waitFor(() => expect(mockEnd).toHaveBeenCalledTimes(1));
  });

  test('not forced: stays signed in', async () => {
    mockAuth.user = { requiresPasswordChange: false, role: 'RECEPTIONIST' };
    render(<ReceptionistChangePasswordPage />);
    await changePassword();
    await waitFor(() => expect((toast.success as jest.Mock)).toHaveBeenCalled());
    expect(mockEnd).not.toHaveBeenCalled();
  });
});

describe('sign-in screen note', () => {
  test('shows the short message once after a forced change', () => {
    setLoginNotice('password-changed');
    const { unmount } = render(<LoginForm />);
    expect(screen.getByRole('status')).toHaveTextContent('Password changed. Please sign in again.');
    unmount();
    render(<LoginForm />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  test('ignores an unknown stored value', () => {
    sessionStorage.setItem('evuze.loginNotice', 'something-else');
    expect(takeLoginNotice()).toBeNull();
  });
});

import NursePage from '@/app/hospital/nurse/change-password/page';
import DoctorPage from '@/app/hospital/doctor/change-password/page';
import AdminPage from '@/app/hospital/admin/change-password/page';

describe.each([
  ['hospital nurse', NursePage],
  ['doctor', DoctorPage],
  ['hospital admin', AdminPage],
  ['receptionist', ReceptionistChangePasswordPage],
])('%s first-login password change page', (_n, Page) => {
  test('ends the session after the forced change', async () => {
    mockAuth.user = { requiresPasswordChange: true, role: 'DOCTOR' };
    render(<Page />);
    expect(screen.getByText(/signed out and asked to sign in again/i)).toBeInTheDocument();
    await changePassword();
    await waitFor(() => expect(mockEnd).toHaveBeenCalledTimes(1));
  });
});
