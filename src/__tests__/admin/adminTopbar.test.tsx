import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

let mockPath = '/super-admin/hospitals';
let mockNotifs: any[] = [];
jest.mock('react-i18next', () => {
  const en = jest.requireActual('@/lib/i18n/en').en;
  return {
    useTranslation: () => ({
      i18n: { language: 'en' },
      t: (key: string, def?: string) => {
        const v = key.split('.').reduce<any>((o, k) => (o == null ? o : o[k]), en);
        return typeof v === 'string' ? v : typeof def === 'string' ? def : key;
      },
    }),
  };
});
jest.mock('next/link', () => ({ __esModule: true, default: ({ href, children, ...r }: any) => <a href={href} {...r}>{children}</a> }));
jest.mock('next/navigation', () => ({ usePathname: () => mockPath, useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { email: 'jane.doe@example.org', profile: { firstName: 'Jane', lastName: 'Doe' } }, logout: jest.fn() }) }));
jest.mock('@/hooks/useUnreadNotifications', () => ({
  useUnreadNotifications: () => ({ notifications: mockNotifs, unreadCount: mockNotifs.filter((n) => !n.isRead).length, unreadCapped: false, hasMore: false, loadingMore: false, loadMore: jest.fn() }),
}));
jest.mock('@/components/shell/AppSidebar', () => ({ MenuButton: () => <button>menu</button> }));
jest.mock('@/components/shared/LanguageSwitcher', () => ({ __esModule: true, default: () => <div>lang</div> }));
jest.mock('@/components/help/HelpButton', () => ({ __esModule: true, default: () => <button>help</button> }));
jest.mock('@/components/shared/ThemeToggle', () => ({ __esModule: true, default: () => <button>theme</button> }));

import AdminTopbar, { adminInitials, ADMIN_SECTIONS } from '@/components/shell/AdminTopbar';

beforeEach(() => { mockPath = '/super-admin/hospitals'; mockNotifs = []; });

describe('AdminTopbar', () => {
  test('names the section and the portal, from the real user', () => {
    render(<AdminTopbar portal="super" />);
    expect(screen.getByText('Hospitals')).toBeInTheDocument();
    expect(screen.getByText('Super admin portal')).toBeInTheDocument();
    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
    expect(screen.getByText('JD')).toBeInTheDocument();
  });

  test('no invented notifications: empty list says so and there is no count badge', () => {
    render(<AdminTopbar portal="super" />);
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(screen.getByText('No notifications')).toBeInTheDocument();
    expect(screen.queryByText('New pharmacy registration')).not.toBeInTheDocument();
  });

  test('shows the real unread count and rows', () => {
    mockNotifs = [{ id: 'n1', title: 'Pharmacy submitted', message: 'Sample Pharmacy A', isRead: false }];
    render(<AdminTopbar portal="system" />);
    expect(screen.getByText('1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(screen.getByText('Pharmacy submitted')).toBeInTheDocument();
    // the system admin portal has no notifications page, so no "View all" link
    expect(screen.queryByRole('link', { name: 'View all' })).not.toBeInTheDocument();
  });

  test('system portal names its own sections and label', () => {
    mockPath = '/system-admin/setup-check';
    render(<AdminTopbar portal="system" />);
    expect(screen.getByText('Setup check')).toBeInTheDocument();
    expect(screen.getByText('System admin portal')).toBeInTheDocument();
  });

  test('super admin sees a link to the full notifications page', () => {
    render(<AdminTopbar portal="super" />);
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(screen.getByRole('link', { name: 'View all' })).toHaveAttribute('href', '/super-admin/notifications');
  });

  test('initials fall back to the e-mail, then to the default', () => {
    expect(adminInitials('Ada', 'Lovelace', 'x@y.z', 'SA')).toBe('AL');
    expect(adminInitials('', '', 'bo.ya@example.org', 'SA')).toBe('BO');
    expect(adminInitials('', '', '', 'SY')).toBe('SY');
  });

  test('every section key has a default label', () => {
    for (const p of ['super', 'system'] as const) for (const [, [key, def]] of Object.entries(ADMIN_SECTIONS[p])) { expect(key).toMatch(/\./); expect(def.length).toBeGreaterThan(2); }
  });
});
