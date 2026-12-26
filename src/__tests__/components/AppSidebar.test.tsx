import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Squares2X2Icon, BellIcon } from '@heroicons/react/24/outline';
import AppSidebar from '@/components/shell/AppSidebar';
import AppShell from '@/components/shell/AppShell';

let mockPath = '/patient/dashboard';
jest.mock('next/navigation', () => ({
  usePathname: () => mockPath,
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children, ...rest }: any) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const nav = {
  portalLabel: 'Patient portal',
  homeHref: '/patient/dashboard',
  groups: [
    { title: 'Overview', items: [{ href: '/patient/dashboard', label: 'Dashboard', icon: Squares2X2Icon }] },
    { title: 'Account', items: [{ href: '/patient/notifications', label: 'Notifications', icon: BellIcon, badge: 3 }] },
  ],
  identity: { name: 'Alice Mukamana', subtitle: 'Patient' },
  onSignOut: jest.fn(),
};

beforeEach(() => {
  window.localStorage.clear();
  mockPath = '/patient/dashboard';
  (window as any).matchMedia = (q: string) => ({
    matches: false,
    media: q,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  });
});

describe('AppSidebar', () => {
  it('renders grouped items with labels, identity and sign out', () => {
    render(<AppSidebar {...nav} />);
    expect(screen.getByText('Overview')).toBeInTheDocument();
    expect(screen.getByText('Account')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/patient/dashboard');
    expect(screen.getByRole('link', { name: /Notifications/ })).toBeInTheDocument();
    expect(screen.getByText('Alice Mukamana')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(nav.onSignOut).toHaveBeenCalled();
  });

  it('offers the language switcher in the menu for phones, as 44px type=button controls', () => {
    render(<AppSidebar {...nav} />);
    const rw = screen.getByRole('button', { name: 'RW' });
    expect(rw).toHaveAttribute('type', 'button');
    expect(rw.className).toMatch(/min-h-\[48px\]/);
  });

  it('marks only the current route active, including nested routes', () => {
    mockPath = '/patient/notifications/42';
    render(<AppSidebar {...nav} />);
    expect(screen.getByRole('link', { name: /Notifications/ })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
  });

  it('gives rail links an accessible name and a hover tooltip when collapsed', () => {
    const { container } = render(<AppSidebar {...nav} collapsed onToggleCollapse={jest.fn()} />);
    expect(container.querySelector('aside')).toHaveClass('is-collapsed');
    const link = screen.getByRole('link', { name: 'Dashboard' });
    fireEvent.mouseEnter(link);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Dashboard');
    fireEvent.mouseLeave(link);
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
  });

  it('traps focus in the open drawer and closes on Escape', () => {
    const onClose = jest.fn();
    render(<AppSidebar {...nav} open onClose={onClose} />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close menu' })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});

describe('AppShell collapse persistence', () => {
  const shell = () => (
    <AppShell nav={nav} topbar={() => <div>topbar</div>}>
      <p>page</p>
    </AppShell>
  );

  it('remembers the collapsed choice across mounts', () => {
    const first = render(shell());
    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(first.container.querySelector('aside')).toHaveClass('is-collapsed');
    expect(window.localStorage.getItem('evuze.sidebarCollapsed')).toBe('1');
    first.unmount();

    const second = render(shell());
    expect(second.container.querySelector('aside')).toHaveClass('is-collapsed');
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
  });
});
