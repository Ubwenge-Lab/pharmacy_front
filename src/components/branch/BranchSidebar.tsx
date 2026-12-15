'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  ArrowRightOnRectangleIcon,
  ArrowsRightLeftIcon,
  CalendarDaysIcon,
  ChartBarIcon,
  ClipboardDocumentCheckIcon,
  ClockIcon,
  CubeIcon,
  DocumentArrowUpIcon,
  LockClosedIcon,
  MapIcon,
  ShoppingCartIcon,
  Squares2X2Icon,
  UsersIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { useAuth } from '@/context/AuthContext';
import { useStaffIdentity } from '@/hooks/useStaffIdentity';

/**
 * Branch sidebar, built like every other portal's shell: light, 236px with
 * labels and a 64px rail, grouped nav, identity and sign-out in the footer. It
 * used to be the only dark one (`bg-action-press`) with its own width and a
 * collapsing "Management" dropdown; the design system gives no portal its own
 * shell, so the dropdown is now a plain Management group.
 */

interface BranchSidebarProps {
  open?: boolean;
  onClose?: () => void;
  onOpenSupport?: () => void; // kept for layout compat, no longer renders a button
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}

interface NavItem {
  href: string;
  icon: typeof Squares2X2Icon;
  label: string;
}

export default function BranchSidebar({ open = false, onClose, collapsed = false, onToggleCollapsed }: BranchSidebarProps) {
  const pathname = usePathname();
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const identity = useStaffIdentity();

  const role = user?.role;
  const isManager = role === 'BRANCH_MANAGER';
  const isStaff = role === 'PHARMACIST' || role === 'CASHIER' || role === 'NURSE';

  const groups: { title: string; items: NavItem[] }[] = [
    {
      title: t('staff.groupOverview', 'Overview'),
      items: isManager ? [{ href: '/branch/dashboard', icon: Squares2X2Icon, label: t('branch.dashboard', 'Dashboard') }] : [],
    },
    {
      title: t('branch.groupCounter', 'Counter'),
      items: [
        { href: '/branch/pos', icon: ShoppingCartIcon, label: t('branch.posSale', 'POS sale') },
        { href: '/branch/prescription-upload', icon: DocumentArrowUpIcon, label: t('branch.uploadRx', 'Upload Rx') },
        { href: '/branch/prescriptions', icon: ClipboardDocumentCheckIcon, label: t('branch.rxQueue', 'Rx queue') },
      ],
    },
    {
      title: t('branch.groupManagement', 'Management'),
      items: isManager
        ? [
            { href: '/branch/staff', icon: UsersIcon, label: t('branch.staff', 'Staff') },
            { href: '/branch/attendance', icon: ClockIcon, label: t('branch.attendance', 'Attendance') },
            { href: '/branch/leave', icon: CalendarDaysIcon, label: t('staffLeave.branchTitle', 'Leave') },
            { href: '/branch/analytics', icon: ChartBarIcon, label: t('branch.analytics', 'Analytics') },
            { href: '/branch/inventory', icon: CubeIcon, label: t('branch.inventory', 'Inventory') },
            { href: '/branch/transfers', icon: ArrowsRightLeftIcon, label: t('branch.transfers', 'Transfers') },
            { href: '/branch/map', icon: MapIcon, label: t('branch.networkMap', 'Network map') },
          ]
        : [],
    },
    {
      title: t('staff.groupAccount', 'Account'),
      items: [{ href: '/branch/change-password', icon: LockClosedIcon, label: t('branch.changePassword', 'Password') }],
    },
  ].filter((group) => group.items.length > 0);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const roleLabel = identity.role.replace(/_/g, ' ').replace(/^(\w)(.*)$/, (_m, a: string, b: string) => a + b.toLowerCase());

  return (
    <aside
      className={`app-side fixed inset-y-0 left-0 z-40 flex flex-col border-r border-rule bg-tile transition-[width,transform] duration-[160ms] ease-out ${
        collapsed ? 'is-collapsed' : ''
      } ${open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
    >
      <div className={`flex items-center gap-2.5 border-b border-rule py-3 ${collapsed ? 'lg:justify-center lg:px-2' : 'px-4'}`}>
        <Link href={isManager ? '/branch/dashboard' : '/branch/pos'} className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] bg-action font-display text-[13px] text-white">E</span>
          <span className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
            <span className="block truncate font-display text-[14.5px] leading-tight text-ink">E-Vuze</span>
            <span className="block text-[8px] font-semibold uppercase tracking-[0.14em] text-muted">
              {isStaff ? t('branch.counter', 'Counter') : t('branch.portal', 'Branch portal')}
            </span>
          </span>
        </Link>

        <button
          onClick={onToggleCollapsed}
          className="ml-auto hidden shrink-0 rounded-[6px] border border-rule px-1.5 py-0.5 text-[10px] leading-none text-muted hover:text-ink lg:block"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand' : 'Collapse'}
        >
          {collapsed ? '»' : '«'}
        </button>

        <button onClick={onClose} className="ml-auto rounded p-1 text-muted lg:hidden" aria-label="Close menu">
          <XMarkIcon className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-2">
        {groups.map((group) => (
          <div key={group.title}>
            <p className={`px-4 pb-1 pt-3 text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted ${collapsed ? 'lg:hidden' : ''}`}>
              {group.title}
            </p>
            <div className={collapsed ? 'lg:pb-1' : ''}>
              {group.items.map(({ href, icon: Icon, label }) => {
                const active = isActive(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={onClose}
                    title={label}
                    className={`mx-2 flex items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-[11.5px] transition-colors ${
                      collapsed ? 'lg:justify-center lg:px-0' : ''
                    } ${active ? 'bg-wash font-semibold text-action' : 'text-muted hover:bg-canvas hover:text-ink'}`}
                  >
                    <Icon className="h-[15px] w-[15px] shrink-0" aria-hidden />
                    <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className={`border-t border-rule px-2 py-3 ${collapsed ? 'lg:px-1' : ''}`}>
        {isStaff && (
          <Link
            href="/staff/dashboard"
            onClick={onClose}
            title={t('branch.exitCounter', 'Exit counter')}
            className={`mx-0 mb-2 flex items-center gap-2.5 rounded-[7px] px-2.5 py-2 text-[11.5px] text-muted transition-colors hover:bg-canvas hover:text-ink ${
              collapsed ? 'lg:justify-center lg:px-0' : ''
            }`}
          >
            <Squares2X2Icon className="h-[15px] w-[15px] shrink-0" aria-hidden />
            <span className={collapsed ? 'lg:hidden' : ''}>{t('branch.exitCounter', 'Exit counter')}</span>
          </Link>
        )}
        <div className={`flex items-center gap-2 ${collapsed ? 'lg:justify-center' : ''}`}>
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-wash text-[9.5px] font-semibold text-action">{identity.initials}</span>
          <span className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
            <span className="block truncate text-[11.5px] font-semibold text-ink">{identity.name}</span>
            <span className="block truncate text-[9px] text-muted">{roleLabel}</span>
          </span>
          <button
            onClick={logout}
            title={t('common.logout', 'Sign out')}
            aria-label={t('common.logout', 'Sign out')}
            className={`ml-auto rounded p-1 text-muted hover:text-ink ${collapsed ? 'lg:hidden' : ''}`}
          >
            <ArrowRightOnRectangleIcon className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
