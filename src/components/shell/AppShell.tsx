'use client';

import { useCallback, useState } from 'react';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useSidebarCollapsed } from '@/hooks/useSidebarCollapsed';
import AppSidebar from './AppSidebar';
import type { AppSidebarProps } from './AppSidebar';

/**
 * Frame shared by every portal: sidebar, top bar slot and a content column.
 * Owns the drawer state and the remembered collapse choice so layouts only have
 * to decide who may see the portal and what its nav contains.
 */

export type SidebarNav = Omit<AppSidebarProps, 'open' | 'onClose' | 'collapsed' | 'onToggleCollapse'>;

interface AppShellProps {
  nav: SidebarNav;
  /** Receives the callback that opens the mobile drawer. */
  topbar: (openMenu: () => void) => ReactNode;
  children: ReactNode;
  /** Optional width cap for the page content, e.g. "mx-auto max-w-[1180px]". */
  contentClassName?: string;
  /** Rendered outside the frame (support bot, toasts). */
  extra?: ReactNode;
}

export default function AppShell({ nav, topbar, children, contentClassName = '', extra }: AppShellProps) {
  const [open, setOpen] = useState(false);
  const { collapsed, toggle } = useSidebarCollapsed();
  const pathname = usePathname();
  const close = useCallback(() => setOpen(false), []);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <AppSidebar {...nav} open={open} onClose={close} collapsed={collapsed} onToggleCollapse={toggle} />
      <div className={`app-main flex min-h-screen min-w-0 flex-col ${collapsed ? 'is-collapsed' : ''}`}>
        {topbar(() => setOpen(true))}
        <main className="min-w-0 flex-1 px-4 py-4 lg:px-6 lg:py-5">
          {/* keyed by route so only the page body eases in; the shell never remounts */}
          <div key={pathname} className={`ev-page ${contentClassName}`}>{children}</div>
        </main>
      </div>
      {extra}
    </div>
  );
}
