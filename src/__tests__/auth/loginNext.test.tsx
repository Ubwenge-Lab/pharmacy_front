import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockLogin = jest.fn().mockResolvedValue(undefined);
let mockSearch = '';
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ login: mockLogin }) }));
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

import LoginForm from '@/app/login/LoginForm';

async function submit() {
  fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'a@b.rw' } });
  fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'secret123' } });
  fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
  await waitFor(() => expect(mockLogin).toHaveBeenCalled());
}

describe('login ?next=', () => {
  beforeEach(() => mockLogin.mockClear());

  test('passes a safe same-origin next to login and keeps it on the sign-up link', async () => {
    mockSearch = 'next=%2Ffind%2Fbranch%2Fb1';
    render(<LoginForm />);
    expect(screen.getByRole('link', { name: /create an account/i })).toHaveAttribute('href', '/signup?next=%2Ffind%2Fbranch%2Fb1');
    await submit();
    expect(mockLogin).toHaveBeenCalledWith('a@b.rw', 'secret123', '/find/branch/b1');
  });

  test.each(['https://evil.example/', '//evil.example', 'javascript:alert(1)'])('drops external next %s', async (bad) => {
    mockSearch = `next=${encodeURIComponent(bad)}`;
    render(<LoginForm />);
    expect(screen.getByRole('link', { name: /create an account/i })).toHaveAttribute('href', '/signup');
    await submit();
    expect(mockLogin).toHaveBeenCalledWith('a@b.rw', 'secret123', null);
  });
});
