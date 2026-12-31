import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';

jest.mock('@/lib/api', () => ({ __esModule: true, default: { post: jest.fn(), get: jest.fn() }, authApi: { forgotPassword: jest.fn(), resetPassword: jest.fn() } }));
jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
jest.mock('react-hot-toast', () => {
  const fn = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() });
  return { __esModule: true, default: fn, toast: fn };
});
jest.mock('@/components/shared/LanguageSwitcher', () => ({ __esModule: true, default: () => null }));
jest.mock('@/lib/features', () => ({ isPatientEnabled: () => true, checkAndSetDevMode: jest.fn() }));
let mockUser: any = null;
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ login: jest.fn(), user: mockUser, logout: jest.fn() }) }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }), useSearchParams: () => new URLSearchParams(), usePathname: () => '/' }));

import i18n from '@/lib/i18n';
import SignupPage from '@/app/signup/page';
import ForgotPasswordPage from '@/app/forgot-password/page';
import LoginScreen from '@/app/login/LoginScreen';
import PharmacyRejectedPage from '@/app/pharmacy-rejected/page';
import api from '@/lib/api';
import PendingApprovalPage from '@/app/pending-approval/page';

beforeEach(() => window.history.pushState({}, '', '/'));
afterAll(async () => { await i18n.changeLanguage('en'); });

const cases: Array<[string, RegExp, RegExp]> = [
  ['fr', /Créez votre compte/, /Welcome back|Create your account|Forgot your password/],
  ['rw', /Fungura konti yawe/, /Welcome back|Create your account|Forgot your password/],
];

describe.each(cases)('auth screens in %s', (lang, signupHeading, english) => {
  beforeEach(async () => { await act(async () => { await i18n.changeLanguage(lang); }); });

  test('sign-up shows translated text only', async () => {
    window.history.pushState({}, '', '/signup');
    render(<SignupPage />);
    await waitFor(() => expect(screen.getByRole('heading', { name: signupHeading })).toBeInTheDocument());
    expect(document.body.textContent).not.toMatch(english);
  });

  test('forgot password shows translated text only', async () => {
    render(<ForgotPasswordPage />);
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 }).textContent).not.toMatch(/Forgot your password/));
    expect(document.body.textContent).not.toMatch(/Enter the email on your account|Check your spam folder/);
  });

  test('sign-in screen shows translated panel text', async () => {
    render(<LoginScreen />);
    await waitFor(() => expect(document.body.textContent).not.toMatch(/Every prescription|Sign in to continue|Welcome back/));
  });

  test('declined pharmacy application shows translated text only', async () => {
    mockUser = { id: 'u1', role: 'PHARMACY', pharmacyStatus: 'REJECTED' };
    (api.get as jest.Mock).mockResolvedValue({ data: { name: 'Demo Pharmacy', rejectionReason: null, reviewedAt: null } });
    render(<PharmacyRejectedPage />);
    await waitFor(() => expect(screen.getByText('Demo Pharmacy')).toBeInTheDocument());
    expect(document.body.textContent).not.toMatch(/Reason given|Resubmit for review|Application declined|Fix what was|Not approved/);
    mockUser = null;
  });

  test('pending approval shows translated text only', async () => {
    mockUser = { id: 'u1', role: 'PHARMACY', pharmacyStatus: 'PENDING', email: 'owner@example.org' };
    render(<PendingApprovalPage />);
    await waitFor(() => expect(screen.getByText('owner@example.org')).toBeInTheDocument());
    expect(document.body.textContent).not.toMatch(/Under review|Nothing is lost|Submitted from|Typical review|Registration/);
    mockUser = null;
  });
});
