/**
 * /hospital/register used to be a standalone form that duplicated facility
 * sign-up. It now redirects into the single flow on /signup, and the behaviour
 * the old tests covered (fields, mismatched passwords, required documents, the
 * POST to /auth/register/hospital) is exercised there.
 */
import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

const mockRedirect = jest.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
  redirect: (url: string) => mockRedirect(url),
}));
jest.mock('@/lib/api', () => ({ __esModule: true, default: { post: jest.fn() } }));
jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
jest.mock('react-hot-toast', () => {
  const fn = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() });
  return { __esModule: true, default: fn, toast: fn };
});
jest.mock('@/lib/errorHandler', () => ({ getErrorMessage: jest.fn((e: any) => e?.message ?? 'Error') }));
jest.mock('@/components/shared/LanguageSwitcher', () => ({ __esModule: true, default: () => null }));
jest.mock('@/lib/features', () => ({ isPatientEnabled: () => true, checkAndSetDevMode: jest.fn() }));

import toast from 'react-hot-toast';
import api from '@/lib/api';
import HospitalRegisterRedirect from '@/app/hospital/register/page';
import SignupPage from '@/app/signup/page';

const mockPost = api.post as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  window.history.pushState({}, '', '/signup');
});

const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function fillHospital({ withLicence = true, confirm = 'SecurePass1!' } = {}) {
  type('Hospital name', 'Test Hospital');
  type('Representative', 'Dr Rep');
  type('Email', 'hospital@test.com');
  type('Phone', '0788000000');
  type('Address', 'KG 1 Ave');
  type('RDB certificate', 'RDB-1');
  if (withLicence) type('Hospital licence', 'LIC-1');
  type('Business registration', 'BR-1');
  type('Date incorporated', '2020-01-15');
  type('Password', 'SecurePass1!');
  type('Confirm password', confirm);
}

describe('/hospital/register (legacy)', () => {
  test('redirects to the facility path on /signup', () => {
    expect(() => HospitalRegisterRedirect()).toThrow('NEXT_REDIRECT:/signup?type=hospital');
    expect(mockRedirect).toHaveBeenCalledWith('/signup?type=hospital');
  });
});

describe('facility registration on /signup?type=hospital', () => {
  beforeEach(() => window.history.pushState({}, '', '/signup?type=hospital'));

  test('opens the hospital form with the expected fields and no staff roles', async () => {
    render(<SignupPage />);
    expect(await screen.findByLabelText('Hospital name')).toBeInTheDocument();
    expect(screen.getByLabelText('Representative')).toBeInTheDocument();
    expect(screen.getByLabelText('Hospital licence')).toBeInTheDocument();
    expect(document.querySelectorAll('input').length).toBeGreaterThan(8);
    expect(screen.queryByText(/doctors, nurses, reception/i)).toBeNull();
  });

  test('shows a toast and does not post when passwords do not match', async () => {
    render(<SignupPage />);
    await screen.findByLabelText('Hospital name');
    fillHospital({ confirm: 'Different1!' });
    fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Passwords do not match.'));
    expect(mockPost).not.toHaveBeenCalled();
  });

  test('requires the licence, registration and RDB details before posting', async () => {
    render(<SignupPage />);
    await screen.findByLabelText('Hospital name');
    fillHospital({ withLicence: false });
    fireEvent.submit(screen.getByRole('button', { name: 'Submit for review' }).closest('form')!);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/licence, RDB/)));
    expect(mockPost).not.toHaveBeenCalled();
  });

  test('posts to /auth/register/hospital and shows the Under review confirmation', async () => {
    mockPost.mockResolvedValue({ data: { message: 'ok' } });
    render(<SignupPage />);
    await screen.findByLabelText('Hospital name');
    fillHospital();
    fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }));

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body] = mockPost.mock.calls[0];
    expect(url).toBe('/auth/register/hospital');
    expect(body).toEqual(
      expect.objectContaining({ hospitalName: 'Test Hospital', hospitalLicense: 'LIC-1', email: 'hospital@test.com' }),
    );
    expect(await screen.findByText('Application under review')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Enter verification code' })).toHaveAttribute(
      'href',
      '/verify-email?email=hospital%40test.com',
    );
  });

  test('a pharmacy owner posts to /auth/register/pharmacy', async () => {
    window.history.pushState({}, '', '/signup?type=pharmacy');
    mockPost.mockResolvedValue({ data: {} });
    render(<SignupPage />);
    await screen.findByLabelText('Pharmacy name');
    type('Pharmacy name', 'Test Pharmacy');
    type('Representative', 'Owner');
    type('Email', 'p@test.com');
    type('Phone', '0788000001');
    type('Address', 'KG 2 Ave');
    type('RDB certificate', 'RDB-2');
    type('Pharmacy licence', 'LIC-2');
    type('Business registration', 'BR-2');
    type('Date incorporated', '2020-01-15');
    type('Password', 'SecurePass1!');
    type('Confirm password', 'SecurePass1!');
    fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledWith('/auth/register/pharmacy', expect.objectContaining({ pharmacyLicense: 'LIC-2' })));
  });
});
