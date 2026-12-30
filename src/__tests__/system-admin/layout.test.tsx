import React from 'react';
import { render, screen } from '@testing-library/react';
import { initI18n } from './kit';

const mockPush = jest.fn();
let mockAuth: { user: { role: string } | null; loading: boolean } = { user: null, loading: false };
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ ...mockAuth, logout: jest.fn() }) }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush, replace: jest.fn() }), usePathname: () => '/system-admin/health' }));
jest.mock('@/components/shell/AppShell', () => ({ __esModule: true, default: ({ nav, children }: any) => (
  <div>{nav.groups.flatMap((g: any) => g.items).map((i: any) => <a key={i.href} href={i.href}>{i.label}</a>)}{children}</div>
) }));
jest.mock('@/components/system-admin/SystemAdminTopbar', () => ({ __esModule: true, default: () => null }));

import SystemAdminLayout from '@/app/system-admin/layout';
beforeAll(initI18n);
beforeEach(() => { jest.clearAllMocks(); });

describe('system-admin layout', () => {
  it('redirects non-system-admin viewers to login and renders nothing', () => {
    mockAuth = { user: { role: 'PATIENT' }, loading: false };
    render(<SystemAdminLayout><p>secret</p></SystemAdminLayout>);
    expect(mockPush).toHaveBeenCalledWith('/login');
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
  });
  it('shows all maintenance nav items to a system admin', () => {
    mockAuth = { user: { role: 'SYSTEM_ADMIN' }, loading: false };
    render(<SystemAdminLayout><p>ok</p></SystemAdminLayout>);
    for (const [label, href] of [['Platform health', '/system-admin/platform'], ['Push check', '/system-admin/push-check'], ['System health', '/system-admin/health'], ['Setup check', '/system-admin/setup-check'], ['Usage', '/system-admin/usage'], ['Error lookup', '/system-admin/errors'], ['Audit logs', '/system-admin/audit-logs'], ['Settings', '/system-admin/settings']]) {
      expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', href);
    }
  });
});
