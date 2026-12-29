import React from 'react';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';

jest.mock('react-i18next', () => {
  const { en } = jest.requireActual('@/lib/i18n/en');
  const look = (k: string): string | undefined => k.split('.').reduce((o: any, p) => (o == null ? o : o[p]), en as any);
  return {
    useTranslation: () => ({
      t: (k: string, v?: string | Record<string, string>) =>
        String(look(k) ?? (typeof v === 'string' ? v : k)).replace(/\{\{(\w+)\}\}/g, (_: string, n: string) => (typeof v === 'object' ? v[n] : '') ?? ''),
    }),
  };
});
jest.mock('@/lib/api', () => {
  const apiObj = { get: jest.fn(), post: jest.fn() };
  return { __esModule: true, default: apiObj, api: apiObj };
});
jest.mock('@/lib/hospital', () => ({ useHospitalId: jest.fn().mockReturnValue('h1') }));

import api from '@/lib/api';
import AdminStaffPage from '@/app/hospital/admin/staff/page';
import { mapResendError } from '@/lib/hospitalStaffOnboard';

const mockGet = api.get as jest.Mock;
const mockPost = api.post as jest.Mock;
const axiosErr = (status: number) => Object.assign(new Error('x'), { isAxiosError: true, response: { status, data: { message: 'x' } } });
const RESEND = '/auth/hospital-staff/s-pending/resend-credentials';

const person = (id: string, first: string, hasTempPassword: boolean) => ({
  id, userId: `u-${id}`, firstName: first, lastName: 'Test', phone: null, department: null, status: 'ACTIVE',
  hasTempPassword, user: { email: `${first.toLowerCase()}@example.org`, role: 'NURSE' },
});

beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockImplementation((url: string) =>
    Promise.resolve({ data: url.endsWith('/staff') ? [person('s-pending', 'Pending', true), person('s-active', 'Active', false)] : [] }));
});

const renderList = async () => {
  render(<AdminStaffPage />);
  await screen.findByText('Pending Test');
};

describe('staff list: resend sign-in details', () => {
  test('the action shows only on rows with a pending temporary password', async () => {
    await renderList();
    expect(screen.getAllByRole('button', { name: 'Resend sign-in details' })).toHaveLength(1);
  });

  test('success: posts without a body, reports the result, never shows a password', async () => {
    mockPost.mockResolvedValue({ data: { message: 'ok', emailSent: true } });
    await renderList();
    fireEvent.click(screen.getByRole('button', { name: 'Resend sign-in details' }));
    expect(await screen.findByText('New sign-in details were sent by email.')).toBeInTheDocument();
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost.mock.calls[0]).toEqual([RESEND]);
    expect(screen.queryByText(/password:/i)).toBeNull();
    // the side panel did not open
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('emailSent false is reported as not delivered', async () => {
    mockPost.mockResolvedValue({ data: { message: 'ok', emailSent: false } });
    await renderList();
    fireEvent.click(screen.getByRole('button', { name: 'Resend sign-in details' }));
    expect(await screen.findByText('The email could not be delivered. Try again later.')).toBeInTheDocument();
  });

  test.each([
    [409, 'This person already set their own password'],
    [429, 'Too many tries, try again in a minute'],
    [403, 'Only the hospital administrator can do this'],
    [404, 'This staff member no longer exists'],
    [500, 'Sign-in details were not sent. Check your connection and try again.'],
  ])('%s is mapped to a plain message', async (status, text) => {
    mockPost.mockRejectedValue(axiosErr(status));
    await renderList();
    fireEvent.click(screen.getByRole('button', { name: 'Resend sign-in details' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
  });

  test('the mapping covers a plain network error', () => {
    expect(mapResendError(new Error('Network Error'))).toEqual({ key: 'staffResend.errGeneric' });
  });
});

describe('Add staff dialog: resend after a failed email', () => {
  const submitNurse = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Add staff' }));
    await screen.findByRole('dialog');
    fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'NURSE' } });
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Amina' } });
    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Mutoni' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'amina@example.org' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await screen.findByText('Account created, but the email could not be delivered.');
  };

  test('emailSent false offers resend with the staffId from the response, then reports the result', async () => {
    mockPost.mockImplementation((url: string) =>
      Promise.resolve({ data: url === '/auth/onboard/hospital-staff' ? { userId: 'u1', staffId: 's-new', emailSent: false } : { message: 'ok', emailSent: true } }));
    render(<AdminStaffPage />);
    await submitNurse();
    const dlg = screen.getByRole('dialog');
    expect(dlg).not.toHaveTextContent('cannot be resent');
    fireEvent.click(within(dlg).getByRole('button', { name: 'Resend sign-in details' }));
    expect(await within(dlg).findByText('New sign-in details were sent by email.')).toBeInTheDocument();
    expect(mockPost).toHaveBeenLastCalledWith('/auth/hospital-staff/s-new/resend-credentials');
  });

  test('a 409 on resend shows the message inside the dialog', async () => {
    mockPost.mockImplementation((url: string) =>
      url === '/auth/onboard/hospital-staff' ? Promise.resolve({ data: { staffId: 's-new', emailSent: false } }) : Promise.reject(axiosErr(409)));
    render(<AdminStaffPage />);
    await submitNurse();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Resend sign-in details' }));
    expect(await screen.findByText('This person already set their own password')).toBeInTheDocument();
  });

  test('no resend button when the email was sent, or when staffId is missing', async () => {
    mockPost.mockResolvedValue({ data: { staffId: 's-new', emailSent: true } });
    render(<AdminStaffPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Add staff' }));
    await screen.findByRole('dialog');
    fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'NURSE' } });
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'A' } });
    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'B' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@example.org' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await screen.findByText(/Account created for/);
    expect(within(screen.getByRole('dialog')).queryByRole('button', { name: 'Resend sign-in details' })).toBeNull();
  });

  test('emailSent false without a staffId (older API) shows no resend button', async () => {
    mockPost.mockResolvedValue({ data: { userId: 'u1', emailSent: false } });
    render(<AdminStaffPage />);
    await submitNurse();
    expect(within(screen.getByRole('dialog')).queryByRole('button', { name: 'Resend sign-in details' })).toBeNull();
  });
});
