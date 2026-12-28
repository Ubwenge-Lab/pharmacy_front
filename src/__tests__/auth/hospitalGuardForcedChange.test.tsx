import React from 'react';
import { render, waitFor } from '@testing-library/react';

const mockPush = jest.fn();
let mockPath = '/hospital/doctor/dashboard';
const auth: { user: Record<string, unknown> | null } = { user: null };
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }), usePathname: () => mockPath }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: auth.user, loading: false }) }));
jest.mock('@/lib/auth', () => ({ ...jest.requireActual('@/lib/auth'), isAuthenticated: () => true }));

import HospitalGuard from '@/components/guards/HospitalGuard';

const settle = () => new Promise((r) => setTimeout(r, 20));
beforeEach(() => jest.clearAllMocks());

describe('HospitalGuard while the password is temporary', () => {
  test('other pages of the role redirect to change-password', async () => {
    auth.user = { role: 'DOCTOR', hospitalId: 'h1', requiresPasswordChange: true };
    render(<HospitalGuard allowedRole="DOCTOR"><p>x</p></HospitalGuard>);
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/hospital/doctor/change-password'));
  });

  test('the change-password page itself does not redirect', async () => {
    auth.user = { role: 'DOCTOR', hospitalId: 'h1', requiresPasswordChange: true };
    mockPath = '/hospital/doctor/change-password';
    render(<HospitalGuard allowedRole="DOCTOR"><p>y</p></HospitalGuard>);
    await settle();
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('an unflagged account is left alone', async () => {
    auth.user = { role: 'DOCTOR', hospitalId: 'h1', requiresPasswordChange: false };
    mockPath = '/hospital/doctor/dashboard';
    render(<HospitalGuard allowedRole="DOCTOR"><p>z</p></HospitalGuard>);
    await settle();
    expect(mockPush).not.toHaveBeenCalled();
  });
});
