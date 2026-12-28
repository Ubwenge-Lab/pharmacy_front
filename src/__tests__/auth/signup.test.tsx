import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';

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

  test('role is the first choice: three cards, patient selected, staff note under them', () => {
    render(<SignupPage />);
    const group = screen.getByRole('radiogroup', { name: 'Who is this account for?' });
    const radios = within(group).getAllByRole('radio');
    expect(radios.map((r) => r.textContent)).toEqual([
      expect.stringContaining('Patient'),
      expect.stringContaining('Pharmacy owner'),
      expect.stringContaining('Hospital or clinic owner'),
    ]);
    expect(radios[0]).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText(/do not sign up here/i)).toBeInTheDocument();
    // the group comes before every form field in the page
    expect(group.compareDocumentPosition(screen.getByLabelText('First name')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('choosing a facility role swaps the fields, arrow keys move the choice', () => {
    render(<SignupPage />);
    fireEvent.click(screen.getByRole('radio', { name: /Pharmacy owner/ }));
    expect(screen.getByLabelText('Pharmacy name')).toBeInTheDocument();
    expect(screen.queryByLabelText('First name')).toBeNull();
    fireEvent.keyDown(screen.getByRole('radiogroup'), { key: 'ArrowDown' });
    expect(screen.getByRole('radio', { name: /Hospital or clinic owner/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByLabelText('Hospital name')).toBeInTheDocument();
  });

  test('facility form: three numbered sections, only the first open; Continue opens the next', () => {
    render(<SignupPage />);
    fireEvent.click(screen.getByRole('radio', { name: /Pharmacy owner/ }));
    const heads = screen.getAllByRole('button', { name: /^(Name and address|Your account|Numbers and location)/ });
    expect(heads).toHaveLength(3);
    expect(heads.map((h) => h.getAttribute('aria-expanded'))).toEqual(['true', 'false', 'false']);
    // every field is still in the page (nothing unmounted), just hidden
    expect(screen.getByLabelText('Email', { selector: 'input' })).not.toBeVisible();
    fireEvent.click(screen.getAllByRole('button', { name: 'Continue' })[0]);
    expect(screen.getAllByRole('button', { name: /^(Name and address|Your account|Numbers and location)/ })[1]).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByLabelText('Email', { selector: 'input' })).toBeVisible();
  });

  test('submitting with a required field empty in a closed section opens that section', () => {
    render(<SignupPage />);
    fireEvent.click(screen.getByRole('radio', { name: /Pharmacy owner/ }));
    fireEvent.change(screen.getByLabelText('Pharmacy name'), { target: { value: 'P' } });
    fireEvent.change(screen.getByLabelText('Representative'), { target: { value: 'R' } });
    fireEvent.change(screen.getByLabelText('Address'), { target: { value: 'A' } });
    fireEvent.change(screen.getByLabelText('Date incorporated'), { target: { value: '2020-01-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }));
    expect(screen.getAllByRole('button', { name: /^(Name and address|Your account|Numbers and location)/ })[1]).toHaveAttribute('aria-expanded', 'true');
  });
});
