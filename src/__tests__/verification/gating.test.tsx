import React from 'react';
import { render, screen, renderHook } from '@testing-library/react';
import { initI18n } from './testkit';

const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockUser: { role: string } | null = null;
let mockLoading = false;

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  usePathname: () => '/',
}));
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser, loading: mockLoading, logout: jest.fn() }),
}));
jest.mock('@/components/shell/AppShell', () => ({ __esModule: true, default: ({ children }: { children: React.ReactNode }) => <div data-testid="shell">{children}</div> }));
jest.mock('@/components/super-admin/SuperAdminTopbar', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/shared/SupportBot', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/verification/VerificationChecklist', () => ({ __esModule: true, default: () => <div>checklist</div> }));
jest.mock('@/hooks/useStaffIdentity', () => ({ useStaffIdentity: () => ({ name: 'N', initials: 'N' }) }));
jest.mock('@/hooks/useStaffPermissions', () => ({ useStaffPermissions: () => ({ can: () => true }) }));

import SuperAdminLayout from '@/app/super-admin/layout';
import BranchVerificationPage from '@/app/branch/verification/page';
import { useSuperAdminNav, usePharmacyNav, useBranchNav, useHospitalNav } from '@/components/shell/portalNav';

beforeAll(initI18n);
beforeEach(() => {
  jest.clearAllMocks();
  mockUser = null;
  mockLoading = false;
});

const hrefs = (nav: { groups: Array<{ items: Array<{ href: string }> }> }) => nav.groups.flatMap((g) => g.items.map((i) => i.href));

describe('role gating', () => {
  it('sends a non-super-admin away from /super-admin pages', () => {
    mockUser = { role: 'PHARMACY' };
    render(<SuperAdminLayout><div>queue</div></SuperAdminLayout>);
    expect(mockPush).toHaveBeenCalledWith('/login');
    expect(screen.queryByText('queue')).toBeNull();
  });

  it('shows the queue to a super admin', () => {
    mockUser = { role: 'SUPER_ADMIN' };
    render(<SuperAdminLayout><div>queue</div></SuperAdminLayout>);
    expect(screen.getByText('queue')).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('keeps counter staff out of the branch verification page', () => {
    mockUser = { role: 'CASHIER' };
    render(<BranchVerificationPage />);
    expect(mockReplace).toHaveBeenCalledWith('/branch/pos');
    expect(screen.queryByText('checklist')).toBeNull();
  });

  it('shows the branch manager the checklist', () => {
    mockUser = { role: 'BRANCH_MANAGER' };
    render(<BranchVerificationPage />);
    expect(screen.getByText('checklist')).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

describe('navigation', () => {
  it('lists Verification for owner, hospital admin and branch manager, and the queue for the super admin', () => {
    mockUser = { role: 'BRANCH_MANAGER' };
    expect(hrefs(renderHook(() => useBranchNav()).result.current)).toContain('/branch/verification');
    mockUser = { role: 'CASHIER' };
    expect(hrefs(renderHook(() => useBranchNav()).result.current)).not.toContain('/branch/verification');
    mockUser = { role: 'PHARMACY' };
    expect(hrefs(renderHook(() => usePharmacyNav()).result.current)).toContain('/pharmacy/verification');
    expect(hrefs(renderHook(() => useHospitalNav('admin', { userName: 'A', roleLabel: 'Admin' })).result.current)).toContain('/hospital/admin/verification');
    expect(hrefs(renderHook(() => useHospitalNav('doctor', { userName: 'A', roleLabel: 'Dr' })).result.current)).not.toContain('/hospital/admin/verification');
    mockUser = { role: 'SUPER_ADMIN' };
    expect(hrefs(renderHook(() => useSuperAdminNav()).result.current)).toContain('/super-admin/verification');
  });
});
