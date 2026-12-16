import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

jest.mock('@/lib/api', () => ({ __esModule: true, default: { post: jest.fn() } }));
jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
jest.mock('react-hot-toast', () => {
  const fn = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() });
  return { __esModule: true, default: fn, toast: fn };
});
jest.mock('@/components/shared/LanguageSwitcher', () => ({ __esModule: true, default: () => null }));
jest.mock('@/lib/features', () => ({ isPatientEnabled: () => true, checkAndSetDevMode: jest.fn() }));

import SignupPage from '@/app/signup/page';

beforeEach(() => window.history.pushState({}, '', '/signup'));

describe('sign-up', () => {
  test('defaults to the patient form with no tab switcher and no role step', () => {
    render(<SignupPage />);
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
    expect(screen.getByLabelText('First name')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: /sign in or create/i })).toBeNull();
    expect(screen.queryByText('Who are you?')).toBeNull();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
    expect(screen.getByText(/terms of use and privacy policy/i)).toBeInTheDocument();
  });

  test('facility owners take a separate path with plain review and staff wording', () => {
    render(<SignupPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Register a pharmacy or hospital' }));
    expect(screen.getByText('Pharmacy owner')).toBeInTheDocument();
    expect(screen.getByText('Hospital or clinic owner')).toBeInTheDocument();
    expect(screen.getByText(/reviewed and approved before first use/i)).toBeInTheDocument();
    expect(screen.getByText(/administrator creates their accounts/i)).toBeInTheDocument();
    expect(screen.queryByText(/Doctors, nurses, reception, records/)).toBeNull();
  });
});
