import React from 'react';
import { render, screen } from '@testing-library/react';
import { initI18n } from './testkit';

const mockPush = jest.fn();
let mockUser: Record<string, unknown> | null = null;
let mockPath = '/';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), refresh: jest.fn() }),
  usePathname: () => mockPath,
}));
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser, loading: false, logout: jest.fn() }),
}));
jest.mock('@/components/shell/AppShell', () => ({ __esModule: true, default: ({ children }: { children: React.ReactNode }) => <div data-testid="shell">{children}</div> }));
jest.mock('@/components/pharmacy/PharmacyTopbar', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/branch/BranchTopbar', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/hospital/HospitalTopbar', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/shared/SupportBot', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/shared/LanguageSwitcher', () => ({ __esModule: true, default: () => null }));
jest.mock('@/lib/hospital', () => ({ useHospitalAdminUser: () => ({ userName: 'N', roleLabel: 'Admin', hospitalName: 'H' }) }));
jest.mock('@/lib/auth', () => ({ isAuthenticated: () => true, isHospitalNurse: () => false }));
jest.mock('@/components/shell/portalNav', () => ({
  usePharmacyNav: () => ({ groups: [] }),
  useBranchNav: () => ({ groups: [] }),
  useHospitalNav: () => ({ groups: [] }),
}));

import PharmacyLayout from '@/app/pharmacy/layout';
import BranchLayout from '@/app/branch/layout';
import HospitalAdminLayout from '@/app/hospital/admin/layout';
import PendingApprovalPage from '@/app/pending-approval/page';
import BranchPendingPage from '@/app/branch/pending-approval/page';

beforeAll(initI18n);
beforeEach(() => {
  jest.clearAllMocks();
  mockUser = null;
  mockPath = '/';
});

const ui = (L: React.ComponentType<{ children: React.ReactNode }>) => render(<L><div>page</div></L>);

describe('pharmacy layout', () => {
  test.each(['PENDING', 'REJECTED'])('%s applicant sees the verification page in the minimal shell', (s) => {
    mockUser = { role: 'PHARMACY', pharmacyStatus: s };
    mockPath = '/pharmacy/verification';
    ui(PharmacyLayout);
    expect(screen.getByText('page')).toBeInTheDocument();
    expect(screen.getByTestId('applicant-shell')).toBeInTheDocument();
    expect(screen.queryByTestId('shell')).toBeNull();
    expect(mockPush).not.toHaveBeenCalled();
  });

  test.each([['PENDING', '/pending-approval'], ['REJECTED', '/pharmacy-rejected']])('%s applicant is redirected from other pages to %s', (s, to) => {
    mockUser = { role: 'PHARMACY', pharmacyStatus: s };
    mockPath = '/pharmacy/orders';
    ui(PharmacyLayout);
    expect(mockPush).toHaveBeenCalledWith(to);
    expect(screen.queryByText('page')).toBeNull();
  });

  test('approved pharmacy gets the full shell', () => {
    mockUser = { role: 'PHARMACY', pharmacyStatus: 'APPROVED' };
    mockPath = '/pharmacy/verification';
    ui(PharmacyLayout);
    expect(screen.getByTestId('shell')).toBeInTheDocument();
    expect(screen.queryByTestId('applicant-shell')).toBeNull();
  });
});

describe('branch layout', () => {
  test('INVITED/PENDING manager reaches verification in the minimal shell', () => {
    mockUser = { role: 'BRANCH_MANAGER', branchStatus: 'PENDING' };
    mockPath = '/branch/verification';
    ui(BranchLayout);
    expect(screen.getByTestId('applicant-shell')).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('pending manager is still sent from operational pages to the status page', () => {
    mockUser = { role: 'BRANCH_MANAGER', branchStatus: 'INVITED' };
    mockPath = '/branch/dashboard';
    ui(BranchLayout);
    expect(mockPush).toHaveBeenCalledWith('/branch/pending-approval');
  });

  test('approved manager gets the full shell on verification', () => {
    mockUser = { role: 'BRANCH_MANAGER', branchStatus: 'APPROVED' };
    mockPath = '/branch/verification';
    ui(BranchLayout);
    expect(screen.getByTestId('shell')).toBeInTheDocument();
  });

  test('counter staff never get the applicant shell', () => {
    mockUser = { role: 'CASHIER', branchStatus: 'PENDING' };
    mockPath = '/branch/verification';
    ui(BranchLayout);
    expect(screen.queryByTestId('applicant-shell')).toBeNull();
  });
});

describe('hospital admin layout', () => {
  test('pending hospital admin reaches verification in the minimal shell', () => {
    mockUser = { role: 'HOSPITAL_ADMIN', hospitalStatus: 'PENDING' };
    mockPath = '/hospital/admin/verification';
    ui(HospitalAdminLayout);
    expect(screen.getByTestId('applicant-shell')).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });

  test('pending hospital admin is redirected from the dashboard', () => {
    mockUser = { role: 'HOSPITAL_ADMIN', hospitalStatus: 'PENDING' };
    mockPath = '/hospital/admin/dashboard';
    ui(HospitalAdminLayout);
    expect(mockPush).toHaveBeenCalledWith('/pending-approval');
    expect(screen.queryByText('page')).toBeNull();
  });
});

describe('upload call to action', () => {
  const link = () => screen.getByRole('link', { name: /upload your documents/i });

  test('pending pharmacy status page', () => {
    mockUser = { role: 'PHARMACY', pharmacyStatus: 'PENDING', email: 'a@b.c' };
    render(<PendingApprovalPage />);
    expect(link()).toHaveAttribute('href', '/pharmacy/verification');
  });

  test('pending hospital status page', () => {
    mockUser = { role: 'HOSPITAL_ADMIN', hospitalStatus: 'PENDING', email: 'a@b.c' };
    render(<PendingApprovalPage />);
    expect(link()).toHaveAttribute('href', '/hospital/admin/verification');
  });

  test('branch status page', () => {
    mockUser = { role: 'BRANCH_MANAGER', branchStatus: 'PENDING' };
    render(<BranchPendingPage />);
    expect(link()).toHaveAttribute('href', '/branch/verification');
  });

  test('approved pharmacy sees no status page', () => {
    mockUser = { role: 'PHARMACY', pharmacyStatus: 'APPROVED' };
    render(<PendingApprovalPage />);
    expect(screen.queryByRole('link', { name: /upload your documents/i })).toBeNull();
  });
});
