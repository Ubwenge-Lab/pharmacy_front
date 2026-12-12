'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/components/ui';
import { BrandMark } from '@/components/brand/BrandMark';
import { isPatientEnabled } from '@/lib/features';
import {
  Squares2X2Icon,
  ClipboardDocumentListIcon,
  BuildingOffice2Icon,
  MapIcon,
  CubeIcon,
  UsersIcon,
  ChartBarIcon,
  CalendarDaysIcon,
  BellIcon,
  UserCircleIcon,
  XMarkIcon,
  LockClosedIcon,
  ChevronDoubleLeftIcon,
  ChevronDoubleRightIcon,
  ArrowRightOnRectangleIcon,
} from '@heroicons/react/24/outline';

interface PharmacySidebarProps {
  onOpenSupport?: () => void;
  open?: boolean;
  onClose?: () => void;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}

export default function PharmacySidebar({
  open = false,
  onClose,
  collapsed = false,
  onToggleCollapsed,
}: PharmacySidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useTranslation();
  const { logout } = useAuth();

  /**
   * Ten destinations in one flat list is a menu, not a map. Grouped by the
   * question the owner is asking: what is happening now, what is the state of
   * my operation, and what is about me.
   */
  const groups = [
    {
      label: t('pharmacyOwner.groupToday', 'Today'),
      items: [
        { href: '/pharmacy/dashboard', icon: Squares2X2Icon, label: t('pharmacyOwner.dashboard', 'Dashboard') },
        { href: '/pharmacy/orders', icon: ClipboardDocumentListIcon, label: t('pharmacyOwner.orderOverview', 'Orders') },
        { href: '/pharmacy/notifications', icon: BellIcon, label: t('pharmacyOwner.notifications', 'Notifications') },
      ],
    },
    {
      label: t('pharmacyOwner.groupOperation', 'Operation'),
      items: [
        { href: '/pharmacy/branches', icon: BuildingOffice2Icon, label: t('pharmacyOwner.branchManagement', 'Branches') },
        { href: '/pharmacy/map', icon: MapIcon, label: t('pharmacyOwner.branchMap', 'Branch map') },
        { href: '/pharmacy/inventory', icon: CubeIcon, label: t('pharmacyOwner.inventory', 'Inventory') },
        { href: '/pharmacy/patients', icon: UsersIcon, label: t('pharmacyOwner.patients', 'Patients'), locked: !isPatientEnabled() },
      ],
    },
    {
      label: t('pharmacyOwner.groupBusiness', 'Business'),
      items: [
        { href: '/pharmacy/analytics', icon: ChartBarIcon, label: t('pharmacyOwner.analytics', 'Analytics') },
        { href: '/pharmacy/leave', icon: CalendarDaysIcon, label: t('pharmacyOwner.leave', 'Leave') },
      ],
    },
    {
      label: t('pharmacyOwner.groupAccount', 'Account'),
      items: [{ href: '/pharmacy/profile', icon: UserCircleIcon, label: t('pharmacyOwner.profile', 'Profile') }],
    },
  ];

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + '/');

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 flex flex-col border-r border-rule bg-tile',
        'transition-[transform,width] duration-200 ease-out',
        collapsed ? 'w-[236px] lg:w-[68px]' : 'w-[236px]',
        open ? 'translate-x-0' : '-translate-x-full',
        'lg:sticky lg:top-0 lg:min-h-screen lg:translate-x-0 lg:self-start',
      )}
    >
      {/* Brand */}
      <div className={cn('flex items-center gap-2.5 px-4 pb-3.5 pt-4', collapsed && 'lg:justify-center lg:px-0')}>
        <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[7px] bg-action text-white">
          <BrandMark className="h-[17px] w-[17px]" />
        </span>
        <div className={cn('min-w-0 leading-none', collapsed && 'lg:hidden')}>
          <div className="font-display truncate text-[16.5px] tracking-[-0.01em] text-ink">E·Vuze</div>
          <div className="mt-1 text-[8.5px] font-semibold uppercase tracking-[0.16em] text-muted">
            {t('pharmacyOwner.portal', 'Pharmacy portal')}
          </div>
        </div>
        <button
          onClick={onClose}
          className="ml-auto grid h-8 w-8 place-items-center rounded-control text-muted transition-colors hover:bg-canvas hover:text-ink lg:hidden"
          aria-label="Close sidebar"
        >
          <XMarkIcon className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className={cn('flex-1 overflow-y-auto px-2.5 pb-2', collapsed && 'lg:px-1.5')} aria-label="Main">
        {groups.map((group, gi) => (
          <div key={group.label} className={gi === 0 ? '' : 'mt-3'}>
            <p
              className={cn(
                'px-2.5 pb-1 text-[8.5px] font-semibold uppercase tracking-[0.16em] text-muted/80',
                collapsed && 'lg:hidden',
              )}
            >
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onClose}
                      aria-current={active ? 'page' : undefined}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        'flex min-h-[40px] items-center gap-2.5 rounded-control px-2.5 text-[12.5px] transition-colors lg:min-h-[34px]',
                        'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action',
                        collapsed && 'lg:justify-center lg:px-0',
                        active ? 'bg-wash font-semibold text-action' : 'text-muted hover:bg-canvas hover:text-ink',
                      )}
                    >
                      <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-action' : 'text-muted')} aria-hidden />
                      <span className={cn('truncate', collapsed && 'lg:hidden')}>{item.label}</span>
                      {item.locked && (
                        <LockClosedIcon
                          className={cn('ml-auto h-3 w-3 shrink-0 text-muted/70', collapsed && 'lg:hidden')}
                          aria-label={t('common.comingSoon', 'Coming soon')}
                        />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className={cn('border-t border-rule p-2.5', collapsed && 'lg:px-1.5')}>
        {onToggleCollapsed && (
          <button
            onClick={onToggleCollapsed}
            className={cn(
              'mb-1 hidden min-h-[34px] w-full items-center gap-2.5 rounded-control px-2.5 text-[12px] text-muted transition-colors hover:bg-canvas hover:text-ink lg:flex',
              'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action',
              collapsed && 'lg:justify-center lg:px-0',
            )}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronDoubleRightIcon className="h-4 w-4 shrink-0" aria-hidden />
            ) : (
              <>
                <ChevronDoubleLeftIcon className="h-4 w-4 shrink-0" aria-hidden />
                <span>Collapse</span>
              </>
            )}
          </button>
        )}
        <button
          onClick={handleLogout}
          title={collapsed ? t('common.logout', 'Log out') : undefined}
          className={cn(
            'flex min-h-[40px] w-full items-center gap-2.5 rounded-control px-2.5 text-[12.5px] text-muted transition-colors hover:bg-canvas hover:text-alert lg:min-h-[34px]',
            'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action',
            collapsed && 'lg:justify-center lg:px-0',
          )}
        >
          <ArrowRightOnRectangleIcon className="h-4 w-4 shrink-0" aria-hidden />
          <span className={cn(collapsed && 'lg:hidden')}>{t('common.logout', 'Log out')}</span>
        </button>
      </div>
    </aside>
  );
}
