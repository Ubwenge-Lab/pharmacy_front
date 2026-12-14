'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  ArrowRightOnRectangleIcon,
  CalendarDaysIcon,
  ClipboardDocumentListIcon,
  ClockIcon,
  CubeIcon,
  CreditCardIcon,
  LockClosedIcon,
  Squares2X2Icon,
  UserIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { useAuth } from '@/context/AuthContext';
import { useStaffPermissions } from '@/hooks/useStaffPermissions';
import { useStaffIdentity } from '@/hooks/useStaffIdentity';

/**
 * Staff sidebar — the shell from the approved layout.
 *
 * 236px with labels, 64px as a rail, toggled in the header and remembered.
 * Nav is grouped (Overview / Work / Account) rather than a flat list, and the
 * footer carries identity and sign out, so the top bar does not have to.
 */

interface StaffSidebarProps {
  open?: boolean;
  onClose?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

interface NavItem {
  href: string;
  icon: typeof Squares2X2Icon;
  label: string;
}

export default function StaffSidebar({ open = false, onClose, collapsed = false, onToggleCollapse }: StaffSidebarProps) {
  const pathname = usePathname();
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const { can } = useStaffPermissions();

  const isCashier = user?.role === 'CASHIER';

  const groups: { title: string; items: NavItem[] }[] = [
    {
      title: t('staff.groupOverview', 'Overview'),
      items: [{ href: '/staff/dashboard', icon: Squares2X2Icon, label: t('staff.counter', 'Counter') }],
    },
    {
      title: t('staff.groupWork', 'Work'),
      items: [
        ...(isCashier && (can('VIEW_PAYMENTS') || can('PROCESS_PAYMENTS'))
          ? [{ href: '/staff/orders', icon: CreditCardIcon, label: t('cashier.paymentsNav', 'Payments') }]
          : []),
        ...(!isCashier && can('VIEW_PRESCRIPTIONS')
          ? [{ href: '/staff/prescriptions', icon: ClipboardDocumentListIcon, label: t('staff.prescriptions', 'Prescriptions') }]
          : []),
        ...(can('VIEW_INVENTORY') ? [{ href: '/staff/inventory', icon: CubeIcon, label: t('staff.inventory', 'Inventory') }] : []),
        { href: '/staff/attendance', icon: ClockIcon, label: t('staff.attendance', 'Attendance') },
        { href: '/staff/leave', icon: CalendarDaysIcon, label: t('staffLeave.title', 'Leave') },
      ],
    },
    {
      title: t('staff.groupAccount', 'Account'),
      items: [
        { href: '/staff/profile', icon: UserIcon, label: t('staff.profile', 'Profile') },
        { href: '/staff/change-password', icon: LockClosedIcon, label: t('staff.changePassword', 'Password') },
      ],
    },
  ].filter((group) => group.items.length > 0);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const identity = useStaffIdentity();
  const displayName = identity.name;
  const initials = identity.initials;
  const roleLabel = identity.role;

  return (
    <aside
      className={`app-side fixed inset-y-0 left-0 z-40 flex flex-col border-r border-rule bg-tile transition-[width,transform] duration-[160ms] ease-out ${
        collapsed ? 'is-collapsed' : ''
      } ${open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
    >
      <div className={`flex items-center gap-2.5 border-b border-rule py-3 ${collapsed ? 'lg:justify-center lg:px-2' : 'px-4'}`}>
        <Link href="/staff/dashboard" className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] bg-action font-display text-[13px] text-white">
            E
          </span>
          <span className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
            <span className="block truncate font-display text-[14.5px] leading-tight text-ink">E-Vuze</span>
            <span className="block text-[8px] font-semibold uppercase tracking-[0.14em] text-muted">
              {t('topbar.staffPortal', 'Staff')}
            </span>
          </span>
        </Link>

        <button
          onClick={onToggleCollapse}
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
            <p
              className={`px-4 pb-1 pt-3 text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted ${
                collapsed ? 'lg:hidden' : ''
              }`}
            >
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
        <div className={`flex items-center gap-2 ${collapsed ? 'lg:justify-center' : ''}`}>
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-wash text-[9.5px] font-semibold text-action">
            {initials}
          </span>
          <span className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
            <span className="block truncate text-[11.5px] font-semibold text-ink">{displayName}</span>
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
