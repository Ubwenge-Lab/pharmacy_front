import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';

const mockPush = jest.fn();
let mockSearch = '';
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
  useSearchParams: () => new URLSearchParams(mockSearch),
}));
const mockVerify = jest.fn().mockResolvedValue({ message: 'ok' });
const mockResend = jest.fn().mockResolvedValue({});
jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { post: jest.fn().mockResolvedValue({ data: { message: 'ok' } }) },
  authApi: { verifyEmail: (...a: unknown[]) => mockVerify(...a), resendVerificationCode: (...a: unknown[]) => mockResend(...a) },
}));
jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }) }));
jest.mock('@/components/shared/LanguageSwitcher', () => ({ __esModule: true, default: () => null }));
jest.mock('@/lib/features', () => ({ isPatientEnabled: () => true, checkAndSetDevMode: jest.fn() }));

import VerifyEmailPage from '@/app/verify-email/page';
import SignupPage from '@/app/signup/page';
import { verifyEmailUrl, rememberNext, recallNext } from '@/lib/safeNext';
import api from '@/lib/api';

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  sessionStorage.clear();
});
afterEach(() => jest.useRealTimers());

async function verify() {
  const boxes = screen.getAllByLabelText(/^Digit/);
  '12345'.split('').forEach((d, i) => fireEvent.change(boxes[i], { target: { value: d } }));
  fireEvent.click(screen.getByRole('button', { name: /verify and continue/i }));
  await waitFor(() => expect(mockVerify).toHaveBeenCalled());
  await act(async () => { jest.advanceTimersByTime(1500); });
}

describe('next survives sign-up -> verify -> login', () => {
  test('verifyEmailUrl keeps only a validated next', () => {
    expect(verifyEmailUrl('a@b.rw', '/find/branch/1')).toBe('/verify-email?email=a%40b.rw&next=%2Ffind%2Fbranch%2F1');
    expect(verifyEmailUrl('a@b.rw', 'https://evil.example')).toBe('/verify-email?email=a%40b.rw');
    expect(verifyEmailUrl('a@b.rw', '//evil.example')).toBe('/verify-email?email=a%40b.rw');
    expect(verifyEmailUrl('a@b.rw', '/staff/x')).toBe('/verify-email?email=a%40b.rw');
  });

  test('sessionStorage holds only a validated path', () => {
    rememberNext('https://evil.example');
    expect(recallNext(null)).toBeNull();
    rememberNext('/patient/orders');
    expect(recallNext(null)).toBe('/patient/orders');
    sessionStorage.setItem('evuze.auth.next', 'https://evil.example');
    expect(recallNext(null)).toBeNull();
  });

  test('post-verification redirect goes to /login?next=…', async () => {
    mockSearch = 'email=a%40b.rw&next=%2Ffind';
    render(<VerifyEmailPage />);
    await verify();
    expect(mockPush).toHaveBeenCalledWith('/login?next=%2Ffind');
  });

  test('falls back to the remembered path when the link has no next', async () => {
    rememberNext('/find/branch/9');
    mockSearch = 'email=a%40b.rw';
    render(<VerifyEmailPage />);
    await verify();
    expect(mockPush).toHaveBeenCalledWith('/login?next=%2Ffind%2Fbranch%2F9');
    expect(sessionStorage.getItem('evuze.auth.next')).toBeNull();
  });

  test('an open-redirect next is dropped', async () => {
    mockSearch = 'email=a%40b.rw&next=https%3A%2F%2Fevil.example';
    render(<VerifyEmailPage />);
    await verify();
    expect(mockPush).toHaveBeenCalledWith('/login');
  });

  test('resend keeps the page (and so next) in place; back link carries next', () => {
    mockSearch = 'email=a%40b.rw&next=%2Fpatient';
    render(<VerifyEmailPage />);
    expect(screen.getByRole('link', { name: /back to sign in/i })).toHaveAttribute('href', '/login?next=%2Fpatient');
  });

  test('sign-up forwards next to /verify-email and remembers it', async () => {
    mockSearch = 'next=%2Ffind';
    render(<SignupPage />);
    const f = (l: string, v: string) => fireEvent.change(screen.getByLabelText(l), { target: { value: v } });
    f('First name', 'Aline'); f('Last name', 'Uwase'); f('Email', 'a@b.rw');
    const pw = screen.getAllByLabelText(/password/i);
    pw.forEach((el) => fireEvent.change(el, { target: { value: 'Str0ngPass!' } }));
    fireEvent.submit(screen.getByLabelText('First name').closest('form')!);
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/verify-email?email=a%40b.rw&next=%2Ffind'));
    expect(sessionStorage.getItem('evuze.auth.next')).toBe('/find');
  });
});
