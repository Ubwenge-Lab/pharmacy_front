import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockLogin = jest.fn();
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ login: mockLogin }) }));
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(''),
}));

import LoginForm from '@/app/login/LoginForm';
import PasswordField from '@/components/auth/PasswordField';

function setPointer(fine: boolean) {
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: fine,
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    addListener: jest.fn(),
    removeListener: jest.fn(),
  })) as unknown as typeof window.matchMedia;
}

describe('sign-in quick wins', () => {
  beforeEach(() => {
    mockLogin.mockReset();
    setPointer(true);
  });

  test('no disabled Google or SSO buttons, no "not enabled" note', () => {
    render(<LoginForm />);
    expect(screen.queryByText(/google/i)).toBeNull();
    expect(screen.queryByText(/sso/i)).toBeNull();
    expect(screen.queryByText(/or continue with/i)).toBeNull();
    expect(screen.queryAllByRole('button').filter((button) => (button as HTMLButtonElement).disabled && button.textContent !== 'Sign in')).toHaveLength(0);
  });

  test('email is focused on a computer, not on a touch screen', () => {
    const { unmount } = render(<LoginForm />);
    expect(screen.getByLabelText('Email')).toHaveFocus();
    unmount();
    setPointer(false);
    render(<LoginForm />);
    expect(screen.getByLabelText('Email')).not.toHaveFocus();
  });

  test('a failed sign-in shows one alert and moves focus to it', async () => {
    mockLogin.mockRejectedValue(new Error('x'));
    render(<LoginForm />);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.rw' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    const alert = await screen.findByRole('alert');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    await waitFor(() => expect(alert).toHaveFocus());
  });

  test('"Forgot password?" comes after the password field in tab order', () => {
    render(<LoginForm />);
    const password = screen.getByLabelText(/^password/i);
    const forgot = screen.getByRole('link', { name: 'Forgot password?' });
    expect(password.compareDocumentPosition(forgot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('PasswordField', () => {
  test('Show / Hide is a text button that toggles the field type', () => {
    render(<PasswordField label="Password" value="abc" onChange={() => {}} />);
    const input = screen.getByLabelText('Password', { selector: 'input' });
    const toggle = screen.getByRole('button', { name: 'Show password' });
    expect(toggle).toHaveTextContent('Show');
    expect(input).toHaveAttribute('type', 'password');
    fireEvent.click(toggle);
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveTextContent('Hide');
  });

  test('the rule is said once: the error replaces the hint', () => {
    const { rerender } = render(<PasswordField label="Password" meter value="abc" onChange={() => {}} />);
    expect(screen.getByText(/at least 8 characters \(3\/8\)/i)).toBeInTheDocument();
    rerender(<PasswordField label="Password" meter value="abc" onChange={() => {}} error="Use at least 8 characters." />);
    expect(screen.queryByText(/\(3\/8\)/)).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('Use at least 8 characters.');
  });
});
