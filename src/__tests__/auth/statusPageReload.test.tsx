import React from 'react';
import { render, screen } from '@testing-library/react';

const mockPush = jest.fn();
const mockRefresh = jest.fn();
let mockSession: { user: any; loading: boolean } = { user: null, loading: true };
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush, refresh: mockRefresh }) }));
jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href, ...rest }: any) => <a href={href} {...rest}>{children}</a> }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ ...mockSession, logout: jest.fn() }) }));
jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: jest.fn().mockResolvedValue({ data: {} }), put: jest.fn() } }));
jest.mock('@/components/shared/LanguageSwitcher', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/verification/UploadDocumentsCta', () => ({ __esModule: true, default: () => null }));

import PendingApprovalPage from '@/app/pending-approval/page';
import PharmacyRejectedPage from '@/app/pharmacy-rejected/page';

const pending = { id: 'u1', email: 'o@x.rw', role: 'PHARMACY', pharmacyStatus: 'PENDING' };
const rejected = { ...pending, pharmacyStatus: 'REJECTED' };

describe('reloading a status page', () => {
  beforeEach(() => mockPush.mockClear());

  test('/pending-approval does not send you to /login while the mockSession is still loading', () => {
    mockSession = { user: null, loading: true };
    const { rerender } = render(<PendingApprovalPage />);
    expect(mockPush).not.toHaveBeenCalled();
    mockSession = { user: pending, loading: false };
    rerender(<PendingApprovalPage />);
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Application under review');
  });

  test('/pending-approval still sends a signed-out visitor to /login once the mockSession has loaded', () => {
    mockSession = { user: null, loading: false };
    render(<PendingApprovalPage />);
    expect(mockPush).toHaveBeenCalledWith('/login');
  });

  test('/pharmacy-rejected waits for the mockSession too', () => {
    mockSession = { user: null, loading: true };
    const { rerender } = render(<PharmacyRejectedPage />);
    expect(mockPush).not.toHaveBeenCalled();
    mockSession = { user: rejected, loading: false };
    rerender(<PharmacyRejectedPage />);
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('/pharmacy-rejected still sends a signed-out visitor to /login once the mockSession has loaded', () => {
    mockSession = { user: null, loading: false };
    render(<PharmacyRejectedPage />);
    expect(mockPush).toHaveBeenCalledWith('/login');
  });
});
